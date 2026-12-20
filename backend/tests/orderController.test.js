const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Order = require("../models/order");
const Product = require("../models/Product");
const {
  productFixtures,
  orderFixtureId,
} = require("../fixtures/securityTestFixtures");
const {
  createOrder,
  createUpiOrder,
  getSellerOrders,
  updateSellerOrderStatus,
} = require("../controllers/orderController");

const originalOrderCreate = Order.create;
const originalOrderFind = Order.find;
const originalOrderFindOne = Order.findOne;
const originalOrderFindOneAndUpdate = Order.findOneAndUpdate;
const originalProductFindById = Product.findById;
const originalUpiVpa = process.env.UPI_MERCHANT_VPA;
const originalUpiName = process.env.UPI_MERCHANT_NAME;
const originalUpiQrUrl = process.env.UPI_QR_IMAGE_URL;

afterEach(() => {
  Order.create = originalOrderCreate;
  Order.find = originalOrderFind;
  Order.findOne = originalOrderFindOne;
  Order.findOneAndUpdate = originalOrderFindOneAndUpdate;
  Product.findById = originalProductFindById;

  for (const [key, value] of [
    ["UPI_MERCHANT_VPA", originalUpiVpa],
    ["UPI_MERCHANT_NAME", originalUpiName],
    ["UPI_QR_IMAGE_URL", originalUpiQrUrl],
  ]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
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

test("COD order uses database price and rejects quantities beyond stock", async () => {
  const productId = "507f1f77bcf86cd799439011";
  let createdOrder;
  let createCount = 0;
  Product.findById = async () => ({
    _id: productId,
    isActive: true,
    stock: 5,
    name: "Headphones",
    price: 109.99,
    seller: "507f1f77bcf86cd799439012",
  });
  Order.create = async (data) => {
    createCount += 1;
    createdOrder = data;
    return data;
  };

  const request = {
    userId: "507f1f77bcf86cd799439013",
    body: {
      fullName: "Shopper",
      phone: "9876543210",
      address: "Street 1",
      city: "Bhopal",
      state: "Madhya Pradesh",
      pincode: "462001",
      paymentMethod: "cod",
      items: [{ id: productId, quantity: 2 }],
    },
  };
  const response = createResponse();
  await createOrder(request, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 201);
  assert.equal(createdOrder.subtotal, 219.98);
  assert.equal(createdOrder.items[0].price, 109.99);
  assert.equal(createdOrder.items[0].quantity, 2);

  request.body.items = [
    { id: productId, quantity: 3 },
    { id: productId, quantity: 3 },
  ];
  const insufficientStockResponse = createResponse();
  await createOrder(request, insufficientStockResponse, (error) => {
    throw error;
  });

  assert.equal(insufficientStockResponse.statusCode, 400);
  assert.equal(createCount, 1);
});

test("UPI order uses database prices and begins awaiting payment", async () => {
  const orderId = "507f1f77bcf86cd799439011";
  const productId = "507f1f77bcf86cd799439013";
  const userId = "507f1f77bcf86cd799439014";
  const checkoutKey = "checkout-request-123456";
  let createdOrder;
  let existingOrderQuery;
  process.env.UPI_MERCHANT_VPA = "shopkart-test@upi";
  process.env.UPI_MERCHANT_NAME = "ShopKart Test";
  process.env.UPI_QR_IMAGE_URL = "/images/test-qr.jpeg";
  Product.findById = async () => ({
    _id: productId,
    isActive: true,
    stock: 3,
    name: "Keyboard",
    price: 250.5,
    seller: "507f1f77bcf86cd799439015",
  });
  Order.findOne = async (filter) => {
    existingOrderQuery = filter;
    return null;
  };
  Order.create = async (data) => {
    createdOrder = { _id: orderId, ...data };
    return createdOrder;
  };

  const response = createResponse();
  await createUpiOrder(
    {
      userId,
      headers: { "idempotency-key": checkoutKey },
      body: {
        fullName: "Shopper",
        phone: "9876543210",
        address: "Street 1",
        city: "Bhopal",
        state: "Madhya Pradesh",
        pincode: "462001",
        paymentMethod: "upi_qr",
        items: [{ id: productId, quantity: 2 }],
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(existingOrderQuery.checkoutRequestId, checkoutKey);
  assert.equal(existingOrderQuery.user, undefined);
  assert.equal(createdOrder.subtotal, 501);
  assert.equal(createdOrder.paymentMethod, "upi_qr");
  assert.equal(createdOrder.paymentStatus, "pending");
  assert.equal(createdOrder.orderStatus, "awaiting_payment");
  assert.equal(response.body.order._id, orderId);
});

test("UPI order creation requires merchant configuration and a checkout key", async () => {
  delete process.env.UPI_MERCHANT_VPA;
  delete process.env.UPI_MERCHANT_NAME;
  delete process.env.UPI_QR_IMAGE_URL;
  const missingKeyResponse = createResponse();
  const response = createResponse();

  await createUpiOrder(
    {
      userId: "507f1f77bcf86cd799439014",
      body: { paymentMethod: "upi_qr" },
      headers: {},
    },
    missingKeyResponse,
    (error) => {
      throw error;
    }
  );

  assert.equal(missingKeyResponse.statusCode, 400);
  assert.match(missingKeyResponse.body.message, /idempotency key/i);

  const configurationErrors = [];
  await createUpiOrder(
    {
      userId: "507f1f77bcf86cd799439014",
      headers: { "idempotency-key": "checkout-request-123456" },
      body: { paymentMethod: "upi_qr" },
    },
    response,
    (error) => configurationErrors.push(error)
  );
  assert.equal(configurationErrors[0].statusCode, 503);
});

test("an existing UPI checkout key returns its original order", async () => {
  const userId = "507f1f77bcf86cd799439014";
  const existingOrder = {
    _id: "507f1f77bcf86cd799439011",
    user: userId,
  };
  process.env.UPI_MERCHANT_VPA = "shopkart-test@upi";
  process.env.UPI_MERCHANT_NAME = "ShopKart Test";
  process.env.UPI_QR_IMAGE_URL = "/images/test-qr.jpeg";
  Order.findOne = async () => existingOrder;

  const response = createResponse();
  await createUpiOrder(
    {
      userId: "507f1f77bcf86cd799439012",
      headers: { "idempotency-key": "checkout-request-123456" },
      body: { paymentMethod: "upi_qr" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.message, "This checkout request is already in use.");
});

function makeSharedSellerOrder(sellerAId, sellerBId) {
  return {
    _id: orderFixtureId,
    items: [
      {
        productId: productFixtures[0].id,
        seller: sellerAId,
        name: productFixtures[0].name,
        price: productFixtures[0].price,
        quantity: 1,
        orderStatus: "placed",
      },
      {
        productId: productFixtures[1].id,
        seller: sellerBId,
        name: productFixtures[1].name,
        price: productFixtures[1].price,
        quantity: 1,
        orderStatus: "placed",
      },
    ],
    subtotal: productFixtures[0].price + productFixtures[1].price,
    paymentMethod: "cod",
    toObject() {
      return {
        _id: this._id,
        items: this.items.map((item) => ({ ...item })),
        subtotal: this.subtotal,
        paymentMethod: this.paymentMethod,
      };
    },
    async save() {},
  };
}

test("seller order reads return only that seller's items and subtotal", async () => {
  const sellerAId = "seller-A-id";
  const sellerBId = "seller-B-id";
  const order = makeSharedSellerOrder(sellerAId, sellerBId);
  let actualFilter;
  Order.find = (filter) => {
    actualFilter = filter;
    return { sort: async () => [order] };
  };

  const response = createResponse();
  await getSellerOrders({ userId: sellerAId }, response, (error) => {
    throw error;
  });

  assert.equal(actualFilter["items.seller"], sellerAId);
  assert.equal(response.body.orders[0].items.length, 1);
  assert.equal(
    response.body.orders[0].items[0].productId,
    productFixtures[0].id
  );
  assert.equal(response.body.orders[0].subtotal, productFixtures[0].price);
  assert.equal(
    response.body.orders[0].items.some((item) => item.seller === sellerBId),
    false
  );
});

test("Seller A cannot update Seller B's order item or receive it in update responses", async () => {
  const sellerAId = "seller-A-id";
  const sellerBId = "seller-B-id";
  const order = makeSharedSellerOrder(sellerAId, sellerBId);
  const actualFilters = [];
  let saveCount = 0;
  order.save = async () => {
    saveCount += 1;
  };
  Order.findOne = async (filter) => {
    actualFilters.push(filter);
    if (filter["items.seller"] !== sellerAId) return null;
    return order.items.some(
      (item) =>
        item.productId === filter["items.productId"] &&
        item.seller === sellerAId
    )
      ? order
      : null;
  };

  const foreignUpdateResponse = createResponse();
  await updateSellerOrderStatus(
    {
      userId: sellerAId,
      params: { orderId: orderFixtureId, productId: productFixtures[1].id },
      body: { orderStatus: "shipped" },
    },
    foreignUpdateResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(foreignUpdateResponse.statusCode, 404);
  assert.equal(saveCount, 0);
  assert.equal(order.items[1].orderStatus, "placed");

  const ownUpdateResponse = createResponse();
  await updateSellerOrderStatus(
    {
      userId: sellerAId,
      params: { orderId: orderFixtureId, productId: productFixtures[0].id },
      body: { orderStatus: "shipped" },
    },
    ownUpdateResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(ownUpdateResponse.statusCode, 200);
  assert.equal(saveCount, 1);
  assert.equal(order.items[0].orderStatus, "shipped");
  assert.equal(ownUpdateResponse.body.order.items.length, 1);
  assert.equal(
    ownUpdateResponse.body.order.items[0].productId,
    productFixtures[0].id
  );
  assert.equal(ownUpdateResponse.body.order.subtotal, productFixtures[0].price);
  assert.equal(
    ownUpdateResponse.body.order.items.some((item) => item.seller === sellerBId),
    false
  );
  assert.equal(actualFilters.length, 2);
  assert.ok(actualFilters.every((filter) => filter["items.seller"] === sellerAId));
});

test("sellers cannot advance a UPI order before admin verification", async () => {
  let saveCalled = false;
  Order.findOne = async () => ({
    paymentMethod: "upi_qr",
    paymentStatus: "verification_pending",
    items: [
      {
        productId: productFixtures[0].id,
        seller: "seller-A-id",
        orderStatus: "placed",
      },
    ],
    async save() {
      saveCalled = true;
    },
  });
  const response = createResponse();

  await updateSellerOrderStatus(
    {
      userId: "seller-A-id",
      params: {
        orderId: orderFixtureId,
        productId: productFixtures[0].id,
      },
      body: { orderStatus: "shipped" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.equal(saveCalled, false);
});
