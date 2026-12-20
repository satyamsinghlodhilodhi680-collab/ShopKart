const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Order = require("../models/order");
const Product = require("../models/Product");
const {
  getCopilotAnalytics,
  generateCopilotInsights,
  suggestProductDescription,
} = require("../controllers/sellerCopilotController");

const originalProductFind = Product.find;
const originalProductFindOne = Product.findOne;
const originalOrderFind = Order.find;
const originalGeminiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  Product.find = originalProductFind;
  Product.findOne = originalProductFindOne;
  Order.find = originalOrderFind;
  if (originalGeminiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  }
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

function mockSellerData(products, orders, onProductFilter, onOrderFilter) {
  Product.find = (filter) => {
    onProductFilter?.(filter);
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      limit: async (limit) => {
        assert.equal(limit, 200);
        return products;
      },
    };
  };
  Order.find = (filter) => {
    onOrderFilter?.(filter);
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      limit: async (limit) => {
        assert.equal(limit, 1000);
        return orders;
      },
    };
  };
}

test("seller copilot analytics use only authenticated seller products and order lines", async () => {
  const sellerId = "seller-1";
  const productId = "507f1f77bcf86cd799439011";
  const product = {
    _id: productId,
    name: "Cotton Shirt",
    description: "Blue shirt",
    category: "Fashion",
    price: 500,
    stock: 3,
    isActive: true,
  };
  const orders = [
    {
      _id: "order-current",
      createdAt: new Date(),
      orderStatus: "placed",
      paymentStatus: "pending",
      items: [
        { productId, seller: sellerId, quantity: 2, price: 500 },
        { productId: "other-product", seller: "another-seller", quantity: 9, price: 10 },
      ],
    },
    {
      _id: "order-failed",
      createdAt: new Date(),
      orderStatus: "placed",
      paymentStatus: "failed",
      items: [{ productId, seller: sellerId, quantity: 8, price: 500 }],
    },
  ];
  mockSellerData(
    [product],
    orders,
    (filter) => assert.deepEqual(filter, { seller: sellerId }),
    (filter) => {
      assert.equal(filter["items.seller"], sellerId);
      assert.deepEqual(filter.orderStatus, { $nin: ["pending_payment", "cancelled"] });
      assert.ok(filter.createdAt.$gte instanceof Date);
    }
  );

  const response = createResponse();
  await getCopilotAnalytics({ userId: sellerId }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.analytics.current30Days.orderedUnits, 2);
  assert.equal(response.body.analytics.current30Days.placedOrderValue, 1000);
  assert.equal(response.body.analytics.lowStockProducts[0].productId, productId);
  assert.equal(response.body.analytics.products.length, 1);
});

test("seller copilot description suggestions cannot access another seller's product", async () => {
  const sellerId = "seller-1";
  const productId = "507f1f77bcf86cd799439011";
  let actualFilter;
  Product.findOne = (filter) => {
    actualFilter = filter;
    return {
      select: async () => null,
    };
  };
  let forwardedError;
  const response = createResponse();

  await suggestProductDescription(
    { userId: sellerId, params: { productId } },
    response,
    (error) => {
      forwardedError = error;
    }
  );

  assert.deepEqual(actualFilter, { _id: productId, seller: sellerId });
  assert.equal(response.statusCode, 404);
  assert.equal(forwardedError, undefined);
});

test("seller AI insights clearly fail when Gemini credentials are missing", async () => {
  delete process.env.GEMINI_API_KEY;
  mockSellerData([], []);
  let forwardedError;

  await generateCopilotInsights(
    { userId: "seller-1" },
    createResponse(),
    (error) => {
      forwardedError = error;
    }
  );

  assert.equal(forwardedError.statusCode, 503);
  assert.match(forwardedError.message, /GEMINI_API_KEY/);
});
