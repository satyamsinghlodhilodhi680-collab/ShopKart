const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const User = require("../models/user");
const Order = require("../models/order");
const Product = require("../models/Product");
const { getAdminStats } = require("../controllers/adminController");

const originalUserCountDocuments = User.countDocuments;
const originalOrderCountDocuments = Order.countDocuments;
const originalProductCountDocuments = Product.countDocuments;
const originalOrderAggregate = Order.aggregate;
const originalProductAggregate = Product.aggregate;

afterEach(() => {
  User.countDocuments = originalUserCountDocuments;
  Order.countDocuments = originalOrderCountDocuments;
  Product.countDocuments = originalProductCountDocuments;
  Order.aggregate = originalOrderAggregate;
  Product.aggregate = originalProductAggregate;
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

test("admin stats aggregate eligible platform sales and active inventory for a validated range", async () => {
  User.countDocuments = async () => 4;
  Product.countDocuments = async () => 5;
  Order.countDocuments = async (filter) => {
    assert.equal(filter, undefined);
    return 6;
  };
  let salesPipeline;
  let inventoryPipeline;
  Order.aggregate = async (pipeline) => {
    salesPipeline = pipeline;
    return [
      {
        _id: "2025-02-01",
        orderCount: 2,
        orderedUnits: 3,
        placedOrderValue: 450,
      },
    ];
  };
  Product.aggregate = async (pipeline) => {
    inventoryPipeline = pipeline;
    return [
      { activeProducts: 3, unitsAvailable: 21, lowStockProducts: 1 },
    ];
  };
  const response = createResponse();

  await getAdminStats(
    {
      query: { from: "2025-02-01", to: "2025-02-02" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.stats.totalUsers, 4);
  assert.equal(response.body.stats.totalSellers, 4);
  assert.equal(response.body.stats.totalProducts, 5);
  assert.equal(response.body.stats.totalOrders, 6);
  assert.equal(response.body.stats.eligibleOrders, 2);
  assert.equal(response.body.stats.analytics.orders, 2);
  assert.equal(response.body.stats.analytics.placedOrderValue, 450);
  assert.deepEqual(response.body.stats.analytics.dailySales, [
    {
      date: "2025-02-01",
      orders: 2,
      orderedUnits: 3,
      placedOrderValue: 450,
    },
    {
      date: "2025-02-02",
      orders: 0,
      orderedUnits: 0,
      placedOrderValue: 0,
    },
  ]);
  assert.ok(salesPipeline[0].$match.$or.some(
    (condition) =>
      condition.paymentMethod === "cod" &&
      condition.paymentStatus.$ne === "failed"
  ));
  assert.ok(salesPipeline[0].$match.$or.some(
    (condition) => condition.paymentStatus === "paid"
  ));
  assert.ok(salesPipeline[0].$match.orderStatus.$nin.includes("awaiting_payment"));
  assert.ok(salesPipeline[0].$match.orderStatus.$nin.includes("cancelled"));
  assert.ok(
    salesPipeline.some(
      (stage) => stage.$match?.["items.orderStatus"]?.$ne === "cancelled"
    )
  );
  assert.ok(inventoryPipeline.some((stage) => stage.$match?.isActive === true));
  assert.deepEqual(response.body.stats.inventory, {
    activeProducts: 3,
    unitsAvailable: 21,
    lowStockProducts: 1,
    lowStockThreshold: 5,
  });
});

test("admin stats reject invalid ranges before reading analytics", async () => {
  let databaseRead = false;
  Order.aggregate = async () => {
    databaseRead = true;
    return [];
  };
  const response = createResponse();

  await getAdminStats(
    {
      query: { from: "2025-02-30", to: "2025-03-01" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /invalid date/i);
  assert.equal(databaseRead, false);
});
