const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Product = require("../models/Product");
const { productFixtures } = require("../fixtures/securityTestFixtures");
const {
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

const originalCreate = Product.create;
const originalFind = Product.find;
const originalFindOne = Product.findOne;
const originalFindOneAndDelete = Product.findOneAndDelete;

afterEach(() => {
  Product.create = originalCreate;
  Product.find = originalFind;
  Product.findOne = originalFindOne;
  Product.findOneAndDelete = originalFindOneAndDelete;
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("seller product creation validates fields and derives owner from authenticated identity", async () => {
  const sellerId = "507f1f77bcf86cd799439011";
  let createdData;
  Product.create = async (data) => {
    createdData = data;
    return {
      toObject: () => ({ ...data, _id: "product-1" }),
    };
  };

  const response = createResponse();
  await createProduct(
    {
      userId: sellerId,
      body: {
        seller: "another-seller",
        name: "Cotton Shirt",
        brand: "ShopKart Brand",
        description: "Blue cotton shirt",
        price: "299.99",
        category: "Fashion",
        image: "https://images.example.test/shirt.jpg",
        stock: "4",
        isActive: false,
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(createdData.seller, sellerId);
  assert.equal(createdData.brand, "ShopKart Brand");
  assert.equal(createdData.isActive, false);
  assert.equal(response.body.product.seller, sellerId);
  assert.equal(response.body.product.priceHistory, undefined);
});

test("seller product creation rejects malformed fields before persistence", async () => {
  let createCalled = false;
  Product.create = async () => {
    createCalled = true;
  };
  const response = createResponse();

  await createProduct(
    {
      userId: "seller-1",
      body: {
        name: " ",
        description: "A product",
        price: "not-a-price",
        category: "Fashion",
        image: "javascript:alert(1)",
        stock: -2,
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(createCalled, false);
});

test("seller product brand input is length-validated", async () => {
  let createCalled = false;
  Product.create = async () => {
    createCalled = true;
  };
  const response = createResponse();

  await createProduct(
    {
      userId: "seller-1",
      body: {
        name: "Product",
        brand: "x".repeat(101),
        description: "A product",
        price: 10,
        category: "Other",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(createCalled, false);
});

test("seller product list is scoped to the verified seller ID", async () => {
  const sellerId = "seller-1";
  const products = [{ _id: "product-1", seller: sellerId }];
  let actualFilter;
  Product.find = (filter) => {
    actualFilter = filter;
    return {
      select() {
        return this;
      },
      sort: async () => products,
    };
  };
  const response = createResponse();

  await getMyProducts({ userId: sellerId }, response, (error) => {
    throw error;
  });

  assert.deepEqual(actualFilter, { seller: sellerId });
  assert.deepEqual(response.body.products, products);
});

test("single seller product fetch returns only an owned product", async () => {
  const sellerId = "seller-1";
  const productId = "507f1f77bcf86cd799439011";
  const product = { _id: productId, seller: sellerId };
  let actualFilter;
  Product.findOne = (filter) => {
    actualFilter = filter;
    return {
      select: async () => product,
    };
  };
  const response = createResponse();

  await getMyProductById(
    { userId: sellerId, params: { id: productId } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(actualFilter, { _id: productId, seller: sellerId });
  assert.equal(response.body.product, product);
});

test("Seller A cannot read, update, or delete Seller B's product", async () => {
  const sellerId = "seller-A-id";
  const sellerBProductId = productFixtures[1].id;
  const sellerBProduct = {
    _id: sellerBProductId,
    seller: "seller-B-id",
    name: productFixtures[1].name,
  };
  const actualFilters = [];
  Product.findOne = (filter) => {
    actualFilters.push(filter);
    return {
      select: async () =>
        filter.seller === sellerBProduct.seller ? sellerBProduct : null,
    };
  };
  Product.findOneAndDelete = async (filter) => {
    actualFilters.push(filter);
    return filter.seller === sellerBProduct.seller ? sellerBProduct : null;
  };

  const getResponse = createResponse();
  await getMyProductById(
    { userId: sellerId, params: { id: sellerBProductId } },
    getResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(getResponse.statusCode, 404);
  assert.equal(getResponse.body.product, undefined);

  const updateResponse = createResponse();
  await updateProduct(
    {
      userId: sellerId,
      params: { id: sellerBProductId },
      body: { name: "Changed name" },
    },
    updateResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(updateResponse.statusCode, 404);

  const deleteResponse = createResponse();
  await deleteProduct(
    { userId: sellerId, params: { id: sellerBProductId } },
    deleteResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(deleteResponse.statusCode, 404);
  assert.deepEqual(actualFilters, [
    { _id: sellerBProductId, seller: sellerId },
    { _id: sellerBProductId, seller: sellerId },
    { _id: sellerBProductId, seller: sellerId },
  ]);
  assert.equal(sellerBProduct.name, productFixtures[1].name);
  assert.equal(sellerBProduct.seller, "seller-B-id");
});

test("seller product update persists fields only after owned-product lookup", async () => {
  const sellerId = "seller-1";
  const productId = "507f1f77bcf86cd799439011";
  let actualFilter;
  let saved = false;
  const product = {
    _id: productId,
    seller: sellerId,
    name: "Old name",
    description: "Old description",
    price: 99,
    priceHistory: [],
    save: async function save() {
      saved = true;
    },
    toObject() {
      return { _id: this._id, name: this.name, isActive: this.isActive };
    },
  };
  Product.findOne = (filter) => {
    actualFilter = filter;
    return { select: async () => product };
  };
  const response = createResponse();

  await updateProduct(
    {
      userId: sellerId,
      params: { id: productId },
      body: {
        name: "Updated name",
        price: 120,
        isActive: false,
        seller: "attacker-controlled",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(actualFilter, { _id: productId, seller: sellerId });
  assert.equal(saved, true);
  assert.equal(product.name, "Updated name");
  assert.equal(product.price, 120);
  assert.equal(product.isActive, false);
  assert.equal(product.seller, sellerId);
});

test("seller product CRUD routes are role-protected and the owned-product route precedes the public ID route", () => {
  const router = require("../routes/productRoutes");
  const productGetPaths = router.stack
    .filter((layer) => layer.route?.methods.get)
    .map((layer) => layer.route.path);
  const ownedIndex = productGetPaths.indexOf("/my-products/:id");
  const publicIdIndex = productGetPaths.indexOf("/:id");

  assert.ok(ownedIndex >= 0);
  assert.ok(publicIdIndex > ownedIndex);
  assert.ok(productGetPaths.includes("/my-products"));

  for (const layer of router.stack.filter(
    (item) =>
      item.route &&
      ["/my-products", "/my-products/:id", "/", "/:id"].includes(item.route.path) &&
      (item.route.methods.post ||
        item.route.methods.put ||
        item.route.methods.delete ||
        item.route.path.startsWith("/my-products"))
  )) {
    assert.ok(
      layer.route.stack.length >= 2,
      `${layer.route.path} should include authentication and role middleware`
    );
  }
});
