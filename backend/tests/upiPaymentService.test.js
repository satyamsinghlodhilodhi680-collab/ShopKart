const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Order = require("../models/order");
const {
  getUpiPaymentConfig,
  expireAbandonedUpiOrders,
} = require("../services/upiPaymentService");

const originalUpdateMany = Order.updateMany;
const originalConfiguration = {
  vpa: process.env.UPI_MERCHANT_VPA,
  name: process.env.UPI_MERCHANT_NAME,
  qrUrl: process.env.UPI_QR_IMAGE_URL,
  instructions: process.env.UPI_PAYMENT_INSTRUCTIONS,
};

afterEach(() => {
  Order.updateMany = originalUpdateMany;
  for (const [key, value] of [
    ["UPI_MERCHANT_VPA", originalConfiguration.vpa],
    ["UPI_MERCHANT_NAME", originalConfiguration.name],
    ["UPI_QR_IMAGE_URL", originalConfiguration.qrUrl],
    ["UPI_PAYMENT_INSTRUCTIONS", originalConfiguration.instructions],
  ]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("UPI configuration returns validated merchant display settings", () => {
  process.env.UPI_MERCHANT_VPA = "shopkart-test@upi";
  process.env.UPI_MERCHANT_NAME = "ShopKart Test";
  process.env.UPI_QR_IMAGE_URL = "/images/test-qr.jpeg";
  process.env.UPI_PAYMENT_INSTRUCTIONS = "Pay the exact order total.";

  assert.deepEqual(getUpiPaymentConfig(), {
    merchantUpiId: "shopkart-test@upi",
    merchantName: "ShopKart Test",
    qrImageUrl: "/images/test-qr.jpeg",
    instructions: "Pay the exact order total.",
  });
});

test("UPI configuration rejects invalid merchant and image values", () => {
  process.env.UPI_MERCHANT_VPA = "not-a-vpa";
  process.env.UPI_MERCHANT_NAME = "ShopKart Test";
  process.env.UPI_QR_IMAGE_URL = "/images/test-qr.jpeg";

  assert.throws(
    () => getUpiPaymentConfig(),
    (error) => error.statusCode === 503
  );
});

test("abandoned unpaid UPI orders expire without touching COD or verified orders", async () => {
  const now = new Date("2026-12-20T12:00:00.000Z");
  let actual;
  Order.updateMany = async (filter, update) => {
    actual = { filter, update };
    return { modifiedCount: 2 };
  };

  const result = await expireAbandonedUpiOrders(now);

  assert.equal(result.modifiedCount, 2);
  assert.equal(actual.filter.paymentMethod, "upi_qr");
  assert.deepEqual(actual.filter.paymentStatus.$in, ["pending", "rejected"]);
  assert.deepEqual(actual.filter.orderStatus.$in, [
    "awaiting_payment",
    "payment_issue",
  ]);
  assert.equal(actual.filter.paymentExpiresAt.$lte, now);
  assert.deepEqual(actual.update.$set, {
    paymentStatus: "expired",
    orderStatus: "expired",
  });
});
