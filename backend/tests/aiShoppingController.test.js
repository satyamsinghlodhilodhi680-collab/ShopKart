const assert = require("node:assert/strict");
const { test } = require("node:test");
const Product = require("../models/Product");
const Order = require("../models/order");
const {
  chat,
  getConversationHistory,
} = require("../controllers/aiShoppingController");
const { toolRegistry } = require("../services/aiShoppingService");

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookieName: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name) {
      this.cookieName = name;
      return this;
    },
  };
}

test("AI chat rejects an empty message", async () => {
  const response = createResponse();
  await chat(
    { body: { message: "   " }, cookies: {} },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
});

test("AI chat rejects oversized messages", async () => {
  const response = createResponse();
  await chat(
    { body: { message: "x".repeat(1001) }, cookies: {} },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /1000 characters/);
});

test("AI chat rejects invalid conversation IDs", async () => {
  const response = createResponse();
  await chat(
    {
      body: { message: "Find laptops", conversationId: "not-an-object-id" },
      cookies: {},
    },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
});

test("AI conversation history rejects invalid IDs", async () => {
  const response = createResponse();
  await getConversationHistory(
    { params: { conversationId: "bad-id" }, cookies: {} },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
});

test("controlled product search uses active products and inject-safe regex", async () => {
  const originalFind = Product.find;
  let actualFilter;
  Product.find = (filter) => {
    actualFilter = filter;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      limit: async () => [
        {
          _id: "507f1f77bcf86cd799439011",
          name: "Shop Laptop",
          description: "Laptop",
          specifications: "16 GB",
          warranty: "1 year",
          price: 45000,
          category: "Laptops",
          image: "",
          stock: 3,
          isActive: true,
        },
      ],
    };
  };

  try {
    const result = await toolRegistry.search_products({
      search: "gaming.[",
      minPrice: 10000,
      maxPrice: 50000,
      inStock: true,
      limit: 5,
    });
    assert.equal(actualFilter.isActive, true);
    assert.equal(actualFilter.stock.$gt, 0);
    assert.deepEqual(actualFilter.price, { $gte: 10000, $lte: 50000 });
    assert.equal(result.products.length, 1);
    assert.equal(result.products[0].price, 45000);
  } finally {
    Product.find = originalFind;
  }
});

test("guest order tools deny private order access", async () => {
  const orders = await toolRegistry.get_customer_orders(
    {},
    { userId: null, userRole: null }
  );
  const details = await toolRegistry.get_order_details(
    { orderId: "507f1f77bcf86cd799439011" },
    { userId: null, userRole: null }
  );

  assert.equal(orders.authorized, false);
  assert.equal(details.authorized, false);
});

test("customer order details query is scoped to the authenticated customer", async () => {
  const originalFindOne = Order.findOne;
  let actualFilter;
  const orderId = "507f1f77bcf86cd799439012";
  const userId = "507f1f77bcf86cd799439013";

  Order.findOne = (filter) => {
    actualFilter = filter;
    return {
      select: async () => null,
    };
  };

  try {
    const result = await toolRegistry.get_order_details(
      { orderId },
      { userId, userRole: "customer" }
    );
    assert.deepEqual(actualFilter, { _id: orderId, user: userId });
    assert.equal(result.authorized, true);
    assert.equal(result.order, null);
  } finally {
    Order.findOne = originalFindOne;
  }
});
