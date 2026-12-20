const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Product = require("../models/Product");
const User = require("../models/user");
const {
  createProduct,
  updateProduct,
} = require("../controllers/productController");
const {
  getPriceHistory,
  getTrackedProducts,
  trackProduct,
  untrackProduct,
} = require("../controllers/priceTrackingController");

const originalProductFindOne = Product.findOne;
const originalProductCreate = Product.create;
const originalUserFindById = User.findById;
const originalUserUpdateOne = User.updateOne;

afterEach(() => {
  Product.findOne = originalProductFindOne;
  Product.create = originalProductCreate;
  User.findById = originalUserFindById;
  User.updateOne = originalUserUpdateOne;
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

test("public price history returns stored snapshots without inventing legacy data", async () => {
  const snapshots = [
    { price: 250, recordedAt: new Date("2026-01-01T00:00:00Z") },
    { price: 200, recordedAt: new Date("2026-02-01T00:00:00Z") },
  ];
  Product.findOne = async () => ({ price: 200, priceHistory: snapshots });
  const response = createResponse();

  await getPriceHistory(
    { params: { productId: "507f1f77bcf86cd799439011" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.currentPrice, 200);
  assert.deepEqual(response.body.history, snapshots);
  assert.equal(response.body.historyMessage, "");
});

test("price history rejects invalid IDs without querying products", async () => {
  let queried = false;
  Product.findOne = async () => {
    queried = true;
  };
  const response = createResponse();

  await getPriceHistory(
    { params: { productId: "bad-id" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 404);
  assert.equal(queried, false);
});

test("tracking a product stores target price once and reports current target status", async () => {
  const productId = "507f1f77bcf86cd799439011";
  const trackedEntry = { product: productId, targetPrice: 300 };
  let saved = false;
  Product.findOne = async () => ({ price: 275 });
  User.findById = async () => ({
    trackedProducts: [trackedEntry],
    save: async () => {
      saved = true;
    },
  });
  const response = createResponse();

  await trackProduct(
    { userId: "customer-1", params: { productId }, body: { targetPrice: 250 } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(saved, true);
  assert.equal(trackedEntry.targetPrice, 250);
  assert.equal(response.body.isTargetReached, false);
});

test("tracking rejects malformed target price before database access", async () => {
  let queried = false;
  Product.findOne = async () => {
    queried = true;
  };
  const response = createResponse();

  await trackProduct(
    {
      userId: "customer-1",
      params: { productId: "507f1f77bcf86cd799439011" },
      body: { targetPrice: "100" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(queried, false);
});

test("tracking rejects targets with sub-paise precision", async () => {
  let queried = false;
  Product.findOne = async () => {
    queried = true;
  };
  const response = createResponse();

  await trackProduct(
    {
      userId: "customer-1",
      params: { productId: "507f1f77bcf86cd799439011" },
      body: { targetPrice: 1.001 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(queried, false);
});

test("price tracking enforces the per-customer tracked-product limit", async () => {
  const productId = "507f1f77bcf86cd799439011";
  Product.findOne = async () => ({ price: 250 });
  User.findById = async () => ({
    trackedProducts: Array.from({ length: 50 }, (_, index) => ({
      product: `other-product-${index}`,
      targetPrice: null,
    })),
    save: async () => {
      throw new Error("Save must not run when the limit is reached.");
    },
  });
  const response = createResponse();

  await trackProduct(
    {
      userId: "customer-1",
      params: { productId },
      body: { targetPrice: 200 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /up to 50 products/);
});

test("tracked products report target status using current persisted product price", async () => {
  const product = { _id: "product-1", price: 90 };
  User.findById = () => ({
    populate: async () => ({
      trackedProducts: [{ product, targetPrice: 100, createdAt: new Date() }],
    }),
  });
  const response = createResponse();

  await getTrackedProducts({ userId: "customer-1" }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.trackedProducts[0].isTargetReached, true);
});

test("untracking pulls only the requested product from the customer record", async () => {
  let actualFilter;
  let actualUpdate;
  User.updateOne = async (filter, update) => {
    actualFilter = filter;
    actualUpdate = update;
    return { matchedCount: 1 };
  };
  const response = createResponse();

  await untrackProduct(
    {
      userId: "customer-1",
      params: { productId: "507f1f77bcf86cd799439011" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(actualFilter, { _id: "customer-1" });
  assert.deepEqual(actualUpdate, {
    $pull: { trackedProducts: { product: "507f1f77bcf86cd799439011" } },
  });
});

test("seller product price edits append only actual price changes", async () => {
  const product = {
    _id: "507f1f77bcf86cd799439011",
    seller: "seller-1",
    price: 100,
    priceHistory: [],
    async save() {},
    toObject() {
      return {
        _id: this._id,
        seller: this.seller,
        price: this.price,
        priceHistory: this.priceHistory,
      };
    },
  };
  Product.findOne = () => ({
    select: async () => product,
  });
  const response = createResponse();

  await updateProduct(
    {
      userId: "seller-1",
      params: { id: product._id },
      body: { price: 80 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(product.price, 80);
  assert.equal(product.priceHistory.length, 2);
  assert.deepEqual(
    product.priceHistory.map((snapshot) => snapshot.price),
    [100, 80]
  );
  assert.equal(
    product.priceHistory[0].recordedAt.getTime(),
    product.priceHistory[1].recordedAt.getTime()
  );
});

test("new products start a real price history with their creation price", async () => {
  let createdData;
  Product.create = async (data) => {
    createdData = data;
    return { toObject: () => ({ ...data }) };
  };
  const response = createResponse();

  await createProduct(
    {
      userId: "seller-1",
      body: {
        name: "Keyboard",
        description: "Mechanical keyboard",
        price: 1250,
        category: "Electronics",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.ok(createdData.priceHistory, JSON.stringify(createdData));
  assert.equal(createdData.priceHistory.length, 1);
  assert.equal(createdData.priceHistory[0].price, 1250);
  assert.ok(createdData.priceHistory[0].recordedAt instanceof Date);
});

test("saving a product without a price change does not add a price snapshot", async () => {
  const product = {
    _id: "507f1f77bcf86cd799439011",
    seller: "seller-1",
    price: 100,
    priceHistory: [{ price: 100, recordedAt: new Date() }],
    async save() {},
    toObject() {
      return {
        _id: this._id,
        seller: this.seller,
        price: this.price,
        priceHistory: this.priceHistory,
      };
    },
  };
  Product.findOne = () => ({
    select: async () => product,
  });
  const response = createResponse();

  await updateProduct(
    {
      userId: "seller-1",
      params: { id: product._id },
      body: { price: 100 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(product.priceHistory.length, 1);
});
