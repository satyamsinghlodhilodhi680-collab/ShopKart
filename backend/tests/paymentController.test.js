const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const Order = require("../models/order");
const Payment = require("../models/Payment");
const {
  submitUpiPaymentDetails,
  getCustomerPaymentHistory,
  verifyUpiPayment,
  rejectUpiPayment,
} = require("../controllers/paymentController");

const orderId = "507f1f77bcf86cd799439011";
const customerId = "507f1f77bcf86cd799439012";
const paymentId = "507f1f77bcf86cd799439013";
const adminId = "507f1f77bcf86cd799439014";
const originals = {
  orderFindOne: Order.findOne,
  orderFindOneAndUpdate: Order.findOneAndUpdate,
  orderUpdateMany: Order.updateMany,
  paymentCreate: Payment.create,
  paymentFind: Payment.find,
  paymentFindById: Payment.findById,
  paymentFindOne: Payment.findOne,
  paymentFindOneAndUpdate: Payment.findOneAndUpdate,
  startSession: mongoose.startSession,
};

afterEach(() => {
  Order.findOne = originals.orderFindOne;
  Order.findOneAndUpdate = originals.orderFindOneAndUpdate;
  Order.updateMany = originals.orderUpdateMany;
  Payment.create = originals.paymentCreate;
  Payment.find = originals.paymentFind;
  Payment.findById = originals.paymentFindById;
  Payment.findOne = originals.paymentFindOne;
  Payment.findOneAndUpdate = originals.paymentFindOneAndUpdate;
  mongoose.startSession = originals.startSession;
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

function query(value) {
  const result = {
    session: async () => value,
    select() {
      return this;
    },
    sort() {
      return this;
    },
    lean() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
  return result;
}

function installTransactionStub() {
  mongoose.startSession = async () => ({
    async withTransaction(callback) {
      await callback(this);
    },
    async endSession() {},
  });
  Order.updateMany = async () => ({ modifiedCount: 0 });
}

function makePendingOrder(overrides = {}) {
  return {
    _id: orderId,
    user: customerId,
    paymentMethod: "upi_qr",
    paymentStatus: "pending",
    orderStatus: "awaiting_payment",
    paymentExpiresAt: new Date(Date.now() + 60_000),
    paymentAttemptCount: 0,
    subtotal: 99.5,
    ...overrides,
  };
}

function makePendingPayment(overrides = {}) {
  return {
    _id: paymentId,
    order: orderId,
    user: customerId,
    paymentMethod: "upi_qr",
    transactionId: "123456789012",
    transactionIdNormalized: "123456789012",
    expectedAmount: 99.5,
    submittedAmount: 99.5,
    paymentStatus: "verification_pending",
    ...overrides,
  };
}

test("customer UPI submission stores a pending attempt and updates its owned order", async () => {
  installTransactionStub();
  const order = makePendingOrder();
  let created;
  let orderUpdate;
  Order.findOne = () => query(order);
  Order.findOneAndUpdate = async (filter, update) => {
    orderUpdate = { filter, update };
    return { ...order, ...update.$set };
  };
  Payment.findOne = () => query(null);
  Payment.create = async (documents) => {
    created = documents[0];
    return [{ _id: paymentId, ...created }];
  };

  const response = createResponse();
  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: "99.50" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(created.expectedAmount, 99.5);
  assert.equal(created.submittedAmount, 99.5);
  assert.equal(created.paymentStatus, "verification_pending");
  assert.equal(created.transactionIdNormalized, "123456789012");
  assert.equal(orderUpdate.filter.user, customerId);
  assert.equal(orderUpdate.update.$set.paymentStatus, "verification_pending");
  assert.equal(orderUpdate.update.$set.orderStatus, "payment_verification_pending");
  assert.equal(orderUpdate.update.$inc.paymentAttemptCount, 1);
  assert.equal("adminVerificationNotes" in response.body.payment, false);
});

test("customer cannot submit a mismatched amount or another customer's order", async () => {
  installTransactionStub();
  let createCalled = false;
  Order.findOne = () => query(null);
  Payment.create = async () => {
    createCalled = true;
    return [];
  };
  const response = createResponse();
  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: 99.5 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 404);
  assert.equal(createCalled, false);
});

test("customer submission rejects an amount that differs from the server total", async () => {
  installTransactionStub();
  Order.findOne = () => query(makePendingOrder());
  Payment.create = async () => {
    assert.fail("A mismatched amount must not create a payment attempt.");
  };
  const response = createResponse();
  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: 99 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /match the server-calculated order total/);
});

test("customer submission rejects sub-paise precision instead of rounding it", async () => {
  let orderLookupCalled = false;
  Order.updateMany = async () => ({ modifiedCount: 0 });
  Order.findOne = () => {
    orderLookupCalled = true;
    return query(makePendingOrder());
  };
  const response = createResponse();

  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: 99.505 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(orderLookupCalled, false);
});

test("resubmitting the same pending UTR is idempotent and safe for customers", async () => {
  installTransactionStub();
  const existingPayment = makePendingPayment({
    adminVerificationNotes: "private reviewer note",
  });
  Order.findOne = () =>
    query(
      makePendingOrder({
        paymentStatus: "verification_pending",
        orderStatus: "payment_verification_pending",
        paymentRequest: paymentId,
      })
    );
  Payment.findOne = () => query(existingPayment);
  Payment.create = async () => {
    assert.fail("An idempotent retry must not create a duplicate attempt.");
  };

  const response = createResponse();
  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: 99.5 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.payment.transactionId, "123456789012");
  assert.equal("adminVerificationNotes" in response.body.payment, false);
});

test("a rejected UPI payment can be retried with a new normalized UTR", async () => {
  installTransactionStub();
  const order = makePendingOrder({
    paymentStatus: "rejected",
    orderStatus: "payment_issue",
    paymentAttemptCount: 1,
  });
  let created;
  let orderUpdate;
  Order.findOne = () => query(order);
  Payment.findOne = () => query(null);
  Payment.create = async (documents) => {
    created = documents[0];
    return [{ _id: paymentId, ...created }];
  };
  Order.findOneAndUpdate = async (filter, update) => {
    orderUpdate = { filter, update };
    return { ...order, ...update.$set };
  };

  const response = createResponse();
  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "abcdef123456", submittedAmount: 99.5 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(created.transactionIdNormalized, "ABCDEF123456");
  assert.equal(created.attemptNumber, 2);
  assert.equal(orderUpdate.update.$set.orderStatus, "payment_verification_pending");
});

test("customer payment history omits internal admin verification notes", async () => {
  Order.updateMany = async () => ({ modifiedCount: 0 });
  Order.findOne = () => query({ _id: orderId });
  Payment.find = () =>
    query([
      {
        _id: paymentId,
        transactionId: "123456789012",
        expectedAmount: 99.5,
        submittedAmount: 99.5,
        paymentStatus: "rejected",
        verificationStatus: "rejected",
        rejectionReason: "Reference not found",
        adminVerificationNotes: "do not return this",
      },
    ]);

  const response = createResponse();
  await getCustomerPaymentHistory(
    { params: { id: orderId }, userId: customerId },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.payments[0].rejectionReason, "Reference not found");
  assert.equal("adminVerificationNotes" in response.body.payments[0], false);
});

test("admin verification atomically marks payment and order as confirmed", async () => {
  installTransactionStub();
  const payment = makePendingPayment();
  const order = makePendingOrder({
    paymentStatus: "verification_pending",
    orderStatus: "payment_verification_pending",
    paymentRequest: paymentId,
  });
  let paymentUpdate;
  let orderUpdate;
  Payment.findById = () => query(payment);
  Order.findOne = () => query(order);
  Payment.findOne = () => query(null);
  Payment.findOneAndUpdate = async (filter, update) => {
    paymentUpdate = { filter, update };
    return { ...payment, ...update.$set };
  };
  Order.findOneAndUpdate = async (filter, update) => {
    orderUpdate = { filter, update };
    return { ...order, ...update.$set };
  };

  const response = createResponse();
  await verifyUpiPayment(
    {
      params: { paymentId },
      userId: adminId,
      body: { verificationNotes: "Matched merchant bank record." },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(paymentUpdate.update.$set.paymentStatus, "verified");
  assert.equal(paymentUpdate.update.$set.verifiedBy, adminId);
  assert.equal(paymentUpdate.update.$push.auditHistory.newStatus, "verified");
  assert.equal(orderUpdate.update.$set.paymentStatus, "paid");
  assert.equal(orderUpdate.update.$set.orderStatus, "confirmed");
  assert.equal(
    orderUpdate.update.$set["items.$[].orderStatus"],
    "confirmed"
  );
});

test("admin cannot verify a payment whose stored amount differs from the order", async () => {
  installTransactionStub();
  Payment.findById = () => query(makePendingPayment({ submittedAmount: 98 }));
  Order.findOne = () =>
    query(
      makePendingOrder({
        paymentStatus: "verification_pending",
        orderStatus: "payment_verification_pending",
        paymentRequest: paymentId,
      })
    );
  Payment.findOneAndUpdate = async () => {
    assert.fail("An amount mismatch must not update the payment.");
  };
  Order.findOneAndUpdate = async () => {
    assert.fail("An amount mismatch must not confirm the order.");
  };

  const response = createResponse();
  await verifyUpiPayment(
    { params: { paymentId }, userId: adminId, body: {} },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /does not match/);
});

test("duplicate transaction references cannot be submitted on another order", async () => {
  installTransactionStub();
  Order.findOne = () => query(makePendingOrder());
  Payment.findOne = () => query(makePendingPayment({ order: "507f1f77bcf86cd799439099" }));
  Payment.create = async () => {
    assert.fail("A previously used transaction reference must not be stored.");
  };
  const response = createResponse();

  await submitUpiPaymentDetails(
    {
      params: { id: orderId },
      userId: customerId,
      body: { transactionId: "123456789012", submittedAmount: 99.5 },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /already been submitted/);
});

test("a reviewed payment cannot be verified a second time", async () => {
  installTransactionStub();
  Payment.findById = () =>
    query(makePendingPayment({ paymentStatus: "verified" }));
  Payment.findOneAndUpdate = async () => {
    assert.fail("A reviewed payment must not be updated again.");
  };
  Order.findOneAndUpdate = async () => {
    assert.fail("A reviewed payment must not update its order again.");
  };
  const response = createResponse();

  await verifyUpiPayment(
    { params: { paymentId }, userId: adminId, body: {} },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /Only pending/);
});

test("admin rejection requires a customer-visible reason and records the decision", async () => {
  installTransactionStub();
  const payment = makePendingPayment();
  const order = makePendingOrder({
    paymentStatus: "verification_pending",
    orderStatus: "payment_verification_pending",
    paymentRequest: paymentId,
  });
  let paymentUpdate;
  let orderUpdate;
  Payment.findById = () => query(payment);
  Order.findOne = () => query(order);
  Payment.findOneAndUpdate = async (filter, update) => {
    paymentUpdate = { filter, update };
    return { ...payment, ...update.$set };
  };
  Order.findOneAndUpdate = async (filter, update) => {
    orderUpdate = { filter, update };
    return { ...order, ...update.$set };
  };

  const invalidResponse = createResponse();
  await rejectUpiPayment(
    { params: { paymentId }, userId: adminId, body: { rejectionReason: "x" } },
    invalidResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(invalidResponse.statusCode, 400);

  const response = createResponse();
  await rejectUpiPayment(
    {
      params: { paymentId },
      userId: adminId,
      body: { rejectionReason: "Transaction reference not found." },
    },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 200);
  assert.equal(paymentUpdate.update.$set.paymentStatus, "rejected");
  assert.equal(paymentUpdate.update.$set.rejectionReason, "Transaction reference not found.");
  assert.equal(paymentUpdate.update.$push.auditHistory.newStatus, "rejected");
  assert.equal(orderUpdate.update.$set.paymentStatus, "rejected");
  assert.equal(orderUpdate.update.$set.orderStatus, "payment_issue");
});
