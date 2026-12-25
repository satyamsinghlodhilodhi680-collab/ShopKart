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
const originalProductCountDocuments = Product.countDocuments;
const originalProductAggregate = Product.aggregate;
const originalOrderFind = Order.find;
const originalOrderAggregate = Order.aggregate;
const originalGeminiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  Product.find = originalProductFind;
  Product.findOne = originalProductFindOne;
  Product.countDocuments = originalProductCountDocuments;
  Product.aggregate = originalProductAggregate;
  Order.find = originalOrderFind;
  Order.aggregate = originalOrderAggregate;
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

function mockSellerData(
  products,
  rollingAnalytics = { totals: [], products: [] },
  onProductFilter,
  onOrderPipeline
) {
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
  Product.countDocuments = async () => products.length;
  Order.find = () => {
    throw new Error("Seller analytics must not read a capped order page.");
  };
  Order.aggregate = async (pipeline) => {
    onOrderPipeline?.(pipeline);
    return pipeline.some((stage) => stage.$facet)
      ? [rollingAnalytics]
      : [];
  };
}

test("seller copilot analytics use only authenticated seller products and order lines", async () => {
  const sellerId = "507f1f77bcf86cd799439010";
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
  mockSellerData(
    [product],
    {
      totals: [
        {
          _id: "current",
          orders: 2,
          orderedUnits: 5,
          placedOrderValue: 2500,
        },
      ],
      products: [
        {
          _id: { window: "current", productId },
          orderedUnits: 2,
          placedOrderValue: 1000,
        },
      ],
    },
    (filter) => assert.deepEqual(filter, { seller: sellerId }),
    (pipeline) => {
      const filter = pipeline[0].$match;
      assert.equal(String(filter["items.seller"]), sellerId);
      assert.ok(filter.orderStatus.$nin.includes("awaiting_payment"));
      assert.ok(filter.orderStatus.$nin.includes("cancelled"));
      assert.ok(
        filter.$or.some(
          (condition) =>
            condition.paymentMethod === "cod" &&
            condition.paymentStatus.$ne === "failed"
        )
      );
      assert.ok(filter.$or.some((condition) => condition.paymentStatus === "paid"));
      assert.ok(filter.createdAt.$gte instanceof Date);
      assert.ok(
        pipeline.some(
          (stage) => stage.$match?.["items.orderStatus"]?.$ne === "cancelled"
        )
      );
    }
  );

  const response = createResponse();
  await getCopilotAnalytics({ userId: sellerId }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.analytics.current30Days.orders, 2);
  assert.equal(response.body.analytics.current30Days.orderedUnits, 5);
  assert.equal(response.body.analytics.current30Days.placedOrderValue, 2500);
  assert.equal(response.body.analytics.lowStockProducts[0].productId, productId);
  assert.equal(response.body.analytics.products[0].current30Days.orderedUnits, 2);
  assert.equal(response.body.analytics.products.length, 1);
  assert.equal(response.body.analytics.totalProducts, 1);
  assert.equal("cappedOrderHistory" in response.body.analytics, false);
});

test("seller analytics reject invalid ranges before querying sales", async () => {
  const response = createResponse();
  let forwardedError;

  await getCopilotAnalytics(
    { userId: "seller-1", query: { from: "2025-02-02", to: "2025-02-01" } },
    response,
    (error) => {
      forwardedError = error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /start date/i);
  assert.equal(forwardedError, undefined);
});

test("seller selected-range reports aggregate only seller-owned eligible order lines", async () => {
  const sellerId = "507f1f77bcf86cd799439011";
  mockSellerData([]);
  let pipeline;
  Order.aggregate = async (value) => {
    pipeline = value;
    return [
      {
        _id: "2025-02-01",
        orderCount: 1,
        orderedUnits: 2,
        placedOrderValue: 150,
      },
    ];
  };
  const response = createResponse();

  await getCopilotAnalytics(
    {
      userId: sellerId,
      query: { from: "2025-02-01", to: "2025-02-02" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.analytics.selectedRange.dailySales, [
    {
      date: "2025-02-01",
      orders: 1,
      orderedUnits: 2,
      placedOrderValue: 150,
    },
    {
      date: "2025-02-02",
      orders: 0,
      orderedUnits: 0,
      placedOrderValue: 0,
    },
  ]);
  assert.ok(pipeline[0].$match["items.seller"]);
  assert.ok(pipeline[0].$match.$or.some((condition) => condition.paymentStatus === "paid"));
  assert.ok(
    pipeline.some(
      (stage) => stage.$match?.["items.orderStatus"]?.$ne === "cancelled"
    )
  );
});

test("seller rolling analytics include records beyond the old 1,000-order limit", async () => {
  const sellerId = "507f1f77bcf86cd799439011";
  const productId = "507f1f77bcf86cd799439012";
  let rollingPipeline;
  mockSellerData(
    [
      {
        _id: productId,
        name: "Test product",
        description: "",
        category: "Test",
        price: 10,
        stock: 10,
        isActive: true,
      },
    ],
    {
      totals: [
        {
          _id: "current",
          orders: 1001,
          orderedUnits: 1001,
          placedOrderValue: 10010,
        },
      ],
      products: [
        {
          _id: { window: "current", productId },
          orderedUnits: 1001,
          placedOrderValue: 10010,
        },
      ],
    },
    null,
    (pipeline) => {
      rollingPipeline = pipeline;
    }
  );
  const response = createResponse();

  await getCopilotAnalytics({ userId: sellerId }, response, (error) => {
    throw error;
  });

  assert.ok(rollingPipeline.some((stage) => stage.$facet));
  assert.equal(rollingPipeline.some((stage) => stage.$limit), false);
  assert.equal(response.body.analytics.current30Days.orders, 1001);
  assert.equal(response.body.analytics.current30Days.orderedUnits, 1001);
  assert.equal(
    response.body.analytics.products[0].current30Days.placedOrderValue,
    10010
  );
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
  mockSellerData([]);
  let forwardedError;

  await generateCopilotInsights(
    { userId: "507f1f77bcf86cd799439010" },
    createResponse(),
    (error) => {
      forwardedError = error;
    }
  );

  assert.equal(forwardedError.statusCode, 503);
  assert.match(forwardedError.message, /GEMINI_API_KEY/);
});
