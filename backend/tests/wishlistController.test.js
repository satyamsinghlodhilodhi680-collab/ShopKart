const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Product = require("../models/Product");
const User = require("../models/user");
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} = require("../controllers/wishlistController");

const originalProductFindOne = Product.findOne;
const originalUserFindById = User.findById;
const originalUserFindByIdAndUpdate = User.findByIdAndUpdate;
const originalUserUpdateOne = User.updateOne;

afterEach(() => {
  Product.findOne = originalProductFindOne;
  User.findById = originalUserFindById;
  User.findByIdAndUpdate = originalUserFindByIdAndUpdate;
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

test("wishlist endpoint returns active products and removes empty population entries", async () => {
  const products = [{ _id: "product-1", name: "Headphones" }];
  let populateOptions;
  User.findById = () => ({
    populate: async (options) => {
      populateOptions = options;
      return { wishlist: [...products, null] };
    },
  });

  const response = createResponse();
  await getWishlist({ userId: "customer-1" }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(populateOptions.path, "wishlist");
  assert.deepEqual(populateOptions.match, { isActive: true });
  assert.deepEqual(response.body.products, products);
});

test("adding a product validates it and uses addToSet for duplicate safety", async () => {
  const productId = "507f1f77bcf86cd799439011";
  const product = { _id: productId, name: "Headphones" };
  let actualFilter;
  let actualUpdate;
  Product.findOne = (filter) => {
    actualFilter = filter;
    return {
      populate: async () => product,
    };
  };
  User.findByIdAndUpdate = async (_userId, update) => {
    actualUpdate = update;
    return { _id: "customer-1" };
  };

  const response = createResponse();
  await addToWishlist(
    { userId: "customer-1", params: { productId } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(actualFilter, { _id: productId, isActive: true });
  assert.deepEqual(actualUpdate, { $addToSet: { wishlist: productId } });
  assert.equal(response.body.product, product);
});

test("adding an invalid product ID returns a client error without querying models", async () => {
  let productQueryCalled = false;
  Product.findOne = () => {
    productQueryCalled = true;
    return null;
  };

  const response = createResponse();
  await addToWishlist(
    { userId: "customer-1", params: { productId: "not-an-object-id" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(productQueryCalled, false);
});

test("removing a product pulls it from the customer's wishlist", async () => {
  const productId = "507f1f77bcf86cd799439011";
  let actualFilter;
  let actualUpdate;
  User.updateOne = async (filter, update) => {
    actualFilter = filter;
    actualUpdate = update;
    return { matchedCount: 1 };
  };

  const response = createResponse();
  await removeFromWishlist(
    { userId: "customer-1", params: { productId } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(actualFilter, { _id: "customer-1" });
  assert.deepEqual(actualUpdate, { $pull: { wishlist: productId } });
});
