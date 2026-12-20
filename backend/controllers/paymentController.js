const mongoose = require("mongoose");
const Order = require("../models/order");
const Payment = require("../models/Payment");
const User = require("../models/user");
const {
  getUpiPaymentConfig,
  expireAbandonedUpiOrders,
} = require("../services/upiPaymentService");

const transactionIdPattern = /^[A-Za-z0-9][A-Za-z0-9-]{7,39}$/;
const paymentStatuses = new Set([
  "verification_pending",
  "verified",
  "rejected",
  "expired",
]);
const customerPaymentFields =
  "transactionId expectedAmount submittedAmount currency paymentStatus verificationStatus paymentSubmittedAt verifiedAt rejectedAt rejectionReason attemptNumber";

class PaymentRequestError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sendPaymentError(error, res, next) {
  if (error instanceof PaymentRequestError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This transaction reference has already been submitted.",
    });
  }
  return next(error);
}

function amountToPaise(value) {
  if (typeof value !== "number" && typeof value !== "string") {
    return null;
  }
  const amountText = String(value).trim();
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(amountText)) return null;

  const [rupees, paise = ""] = amountText.split(".");
  const totalPaise = Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
  return Number.isSafeInteger(totalPaise) && totalPaise > 0
    ? totalPaise
    : null;
}

function normalizeTransactionId(transactionId) {
  return transactionId.trim().toUpperCase();
}

function safeCustomerPayment(payment) {
  return {
    id: payment._id,
    transactionId: payment.transactionId,
    expectedAmount: payment.expectedAmount,
    submittedAmount: payment.submittedAmount,
    currency: payment.currency,
    paymentStatus: payment.paymentStatus,
    verificationStatus: payment.verificationStatus,
    paymentSubmittedAt: payment.paymentSubmittedAt,
    verifiedAt: payment.verifiedAt,
    rejectedAt: payment.rejectedAt,
    rejectionReason: payment.rejectionReason,
    attemptNumber: payment.attemptNumber,
  };
}

async function withTransaction(callback) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(() => callback(session));
  } finally {
    await session.endSession();
  }
}

const getUpiConfiguration = (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      configuration: getUpiPaymentConfig(),
    });
  } catch (error) {
    return next(error);
  }
};

const submitUpiPaymentDetails = async (req, res, next) => {
  const { id: orderId } = req.params;
  const transactionId =
    typeof req.body?.transactionId === "string"
      ? req.body.transactionId.trim()
      : "";
  const submittedAmountPaise = amountToPaise(req.body?.submittedAmount);

  if (
    !mongoose.isValidObjectId(orderId) ||
    !transactionIdPattern.test(transactionId) ||
    submittedAmountPaise === null
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid UPI transaction reference and amount.",
    });
  }

  const transactionIdNormalized = normalizeTransactionId(transactionId);
  let submittedPayment;
  let alreadySubmitted = false;
  try {
    await expireAbandonedUpiOrders();
    await withTransaction(async (session) => {
      const order = await Order.findOne({
        _id: orderId,
        user: req.userId,
        paymentMethod: "upi_qr",
      }).session(session);

      if (!order) {
        throw new PaymentRequestError(404, "UPI order not found.");
      }
      if (
        order.paymentStatus === "verification_pending" &&
        order.paymentRequest
      ) {
        const existingPayment = await Payment.findOne({
          _id: order.paymentRequest,
          order: order._id,
          user: req.userId,
        }).session(session);
        if (
          existingPayment &&
          existingPayment.transactionIdNormalized === transactionIdNormalized &&
          amountToPaise(existingPayment.submittedAmount) === submittedAmountPaise
        ) {
          submittedPayment = existingPayment;
          alreadySubmitted = true;
          return;
        }
        throw new PaymentRequestError(
          409,
          "Payment details are already awaiting admin verification."
        );
      }
      if (order.paymentStatus === "paid") {
        throw new PaymentRequestError(409, "This order is already paid.");
      }
      if (
        !["pending", "rejected"].includes(order.paymentStatus) ||
        !["awaiting_payment", "payment_issue"].includes(order.orderStatus)
      ) {
        throw new PaymentRequestError(
          409,
          "This order is not accepting UPI payment details."
        );
      }
      if (!order.paymentExpiresAt || order.paymentExpiresAt <= new Date()) {
        throw new PaymentRequestError(
          410,
          "This UPI order has expired. Place a new order to continue."
        );
      }

      const expectedAmountPaise = amountToPaise(order.subtotal);
      if (
        expectedAmountPaise === null ||
        submittedAmountPaise !== expectedAmountPaise
      ) {
        throw new PaymentRequestError(
          400,
          "The submitted amount must match the server-calculated order total."
        );
      }

      const duplicatePayment = await Payment.findOne({
        transactionIdNormalized,
      }).session(session);
      if (duplicatePayment) {
        throw new PaymentRequestError(
          409,
          "This transaction reference has already been submitted."
        );
      }

      const now = new Date();
      const [payment] = await Payment.create(
        [
          {
            order: order._id,
            user: req.userId,
            paymentMethod: "upi_qr",
            transactionId,
            transactionIdNormalized,
            expectedAmount: expectedAmountPaise / 100,
            submittedAmount: submittedAmountPaise / 100,
            currency: "INR",
            paymentStatus: "verification_pending",
            verificationStatus: "pending",
            paymentSubmittedAt: now,
            attemptNumber: Number(order.paymentAttemptCount || 0) + 1,
            auditHistory: [
              {
                actor: req.userId,
                actorRole: "customer",
                action: "submitted",
                previousStatus: order.paymentStatus,
                newStatus: "verification_pending",
                changedAt: now,
              },
            ],
          },
        ],
        { session }
      );

      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          user: req.userId,
          paymentMethod: "upi_qr",
          paymentStatus: order.paymentStatus,
          orderStatus: order.orderStatus,
          paymentAttemptCount: Number(order.paymentAttemptCount || 0),
          paymentExpiresAt: { $gt: now },
        },
        {
          $set: {
            paymentStatus: "verification_pending",
            orderStatus: "payment_verification_pending",
            paymentRequest: payment._id,
          },
          $inc: { paymentAttemptCount: 1 },
        },
        { new: true, session }
      );
      if (!updatedOrder) {
        throw new PaymentRequestError(
          409,
          "The order changed while submitting payment details. Refresh and retry."
        );
      }
      submittedPayment = payment;
    });

    return res.status(alreadySubmitted ? 200 : 201).json({
      success: true,
      message: alreadySubmitted
        ? "These payment details are already awaiting admin verification."
        : "Your payment details have been submitted and are awaiting admin verification.",
      payment: safeCustomerPayment(submittedPayment),
    });
  } catch (error) {
    return sendPaymentError(error, res, next);
  }
};

const getCustomerPaymentHistory = async (req, res, next) => {
  const { id: orderId } = req.params;
  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });
  }

  try {
    await expireAbandonedUpiOrders();
    const order = await Order.findOne({
      _id: orderId,
      user: req.userId,
      paymentMethod: "upi_qr",
    })
      .select("_id")
      .lean();
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "UPI order not found.",
      });
    }

    const payments = await Payment.find({ order: orderId, user: req.userId })
      .select(customerPaymentFields)
      .sort({ attemptNumber: -1 });
    return res.status(200).json({
      success: true,
      payments: payments.map(safeCustomerPayment),
    });
  } catch (error) {
    return next(error);
  }
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseDateFilter(value, endOfDay = false) {
  if (value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? false
    : date;
}

const getAdminPaymentStats = async (req, res, next) => {
  try {
    await expireAbandonedUpiOrders();
    const [
      totalUpiRequests,
      pendingVerification,
      verifiedPayments,
      rejectedPayments,
      expiredPayments,
      verifiedRevenue,
      codOrders,
      codCollections,
    ] = await Promise.all([
      Payment.countDocuments({}),
      Payment.countDocuments({ paymentStatus: "verification_pending" }),
      Payment.countDocuments({ paymentStatus: "verified" }),
      Payment.countDocuments({ paymentStatus: "rejected" }),
      Payment.countDocuments({ paymentStatus: "expired" }),
      Payment.aggregate([
        { $match: { paymentStatus: "verified" } },
        { $group: { _id: null, amount: { $sum: "$submittedAmount" } } },
      ]),
      Order.countDocuments({ paymentMethod: "cod" }),
      Order.aggregate([
        {
          $match: {
            paymentMethod: "cod",
            paymentStatus: "paid",
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            amount: { $sum: "$subtotal" },
          },
        },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalUpiRequests,
        pendingVerification,
        verifiedPayments,
        rejectedPayments,
        expiredPayments,
        verifiedUpiRevenue: verifiedRevenue[0]?.amount || 0,
        codOrders,
        codCollectedOrders: codCollections[0]?.count || 0,
        codCollectedAmount: codCollections[0]?.amount || 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminPayments = async (req, res, next) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const status = req.query.status || "all";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const from = parseDateFilter(req.query.from);
  const to = parseDateFilter(req.query.to, true);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !["all", ...paymentStatuses].includes(status) ||
    search.length > 100 ||
    from === false ||
    to === false ||
    (from && to && from > to)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment list filters.",
    });
  }

  try {
    await expireAbandonedUpiOrders();
    const filter = {};
    if (status !== "all") filter.paymentStatus = status;
    if (from || to) {
      filter.paymentSubmittedAt = {
        ...(from && { $gte: from }),
        ...(to && { $lte: to }),
      };
    }
    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      const matchingUsers = await User.find({
        $or: [{ name: expression }, { email: expression }],
      })
        .select("_id")
        .limit(100)
        .lean();
      filter.$or = [
        { transactionId: expression },
        ...(mongoose.isValidObjectId(search)
          ? [{ order: new mongoose.Types.ObjectId(search) }]
          : []),
        { user: { $in: matchingUsers.map((user) => user._id) } },
      ];
    }

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .select("-adminVerificationNotes")
        .populate("user", "name email")
        .populate("order", "subtotal paymentStatus orderStatus customer items")
        .sort({ paymentSubmittedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Payment.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      payments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminPaymentDetails = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment request ID.",
    });
  }
  try {
    const payment = await Payment.findById(req.params.paymentId)
      .select("+adminVerificationNotes")
      .populate("user", "name email")
      .populate("order")
      .populate("verifiedBy", "name email")
      .populate("auditHistory.actor", "name email");
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment request not found.",
      });
    }
    return res.status(200).json({ success: true, payment });
  } catch (error) {
    return next(error);
  }
};

const verifyUpiPayment = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment request ID.",
    });
  }
  const verificationNotes =
    typeof req.body?.verificationNotes === "string"
      ? req.body.verificationNotes.trim()
      : "";
  if (verificationNotes.length > 1000) {
    return res.status(400).json({
      success: false,
      message: "Verification notes cannot exceed 1000 characters.",
    });
  }

  let verifiedPayment;
  try {
    await withTransaction(async (session) => {
      const payment = await Payment.findById(req.params.paymentId).session(session);
      if (!payment) {
        throw new PaymentRequestError(404, "Payment request not found.");
      }
      if (payment.paymentStatus !== "verification_pending") {
        throw new PaymentRequestError(
          409,
          "Only pending payment requests can be verified."
        );
      }

      const order = await Order.findOne({
        _id: payment.order,
        user: payment.user,
        paymentMethod: "upi_qr",
        paymentRequest: payment._id,
        paymentStatus: "verification_pending",
        orderStatus: "payment_verification_pending",
      }).session(session);
      if (!order) {
        throw new PaymentRequestError(
          409,
          "The associated order is no longer awaiting this payment."
        );
      }
      if (
        amountToPaise(payment.expectedAmount) !== amountToPaise(order.subtotal) ||
        amountToPaise(payment.submittedAmount) !== amountToPaise(order.subtotal)
      ) {
        throw new PaymentRequestError(
          409,
          "The payment amount does not match the stored order total."
        );
      }
      const reusedTransaction = await Payment.findOne({
        transactionIdNormalized: payment.transactionIdNormalized,
        _id: { $ne: payment._id },
      }).session(session);
      if (reusedTransaction) {
        throw new PaymentRequestError(
          409,
          "This transaction reference is already attached to another payment."
        );
      }

      const now = new Date();
      const updatedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          paymentStatus: "verification_pending",
        },
        {
          $set: {
            paymentStatus: "verified",
            verificationStatus: "verified",
            verifiedAt: now,
            verifiedBy: req.userId,
            adminVerificationNotes: verificationNotes,
          },
          $push: {
            auditHistory: {
              actor: req.userId,
              actorRole: "admin",
              action: "verified",
              previousStatus: "verification_pending",
              newStatus: "verified",
              reason: verificationNotes,
              changedAt: now,
            },
          },
        },
        { new: true, session }
      );
      if (!updatedPayment) {
        throw new PaymentRequestError(
          409,
          "This payment request has already been reviewed."
        );
      }
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentRequest: payment._id,
          paymentStatus: "verification_pending",
          orderStatus: "payment_verification_pending",
        },
        {
          $set: {
            paymentStatus: "paid",
            orderStatus: "confirmed",
            "items.$[].orderStatus": "confirmed",
          },
        },
        { new: true, session }
      );
      if (!updatedOrder) {
        throw new PaymentRequestError(
          409,
          "The order status changed during payment verification."
        );
      }
      verifiedPayment = updatedPayment;
    });

    return res.status(200).json({
      success: true,
      message: "Payment successfully verified and order confirmed.",
      payment: verifiedPayment,
    });
  } catch (error) {
    return sendPaymentError(error, res, next);
  }
};

const rejectUpiPayment = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.paymentId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment request ID.",
    });
  }
  const rejectionReason =
    typeof req.body?.rejectionReason === "string"
      ? req.body.rejectionReason.trim()
      : "";
  const adminVerificationNotes =
    typeof req.body?.adminVerificationNotes === "string"
      ? req.body.adminVerificationNotes.trim()
      : "";
  if (rejectionReason.length < 3 || rejectionReason.length > 500) {
    return res.status(400).json({
      success: false,
      message: "A rejection reason between 3 and 500 characters is required.",
    });
  }
  if (adminVerificationNotes.length > 1000) {
    return res.status(400).json({
      success: false,
      message: "Internal verification notes cannot exceed 1000 characters.",
    });
  }

  let rejectedPayment;
  try {
    await withTransaction(async (session) => {
      const payment = await Payment.findById(req.params.paymentId).session(session);
      if (!payment) {
        throw new PaymentRequestError(404, "Payment request not found.");
      }
      if (payment.paymentStatus !== "verification_pending") {
        throw new PaymentRequestError(
          409,
          "Only pending payment requests can be rejected."
        );
      }
      const order = await Order.findOne({
        _id: payment.order,
        user: payment.user,
        paymentMethod: "upi_qr",
        paymentRequest: payment._id,
        paymentStatus: "verification_pending",
        orderStatus: "payment_verification_pending",
      }).session(session);
      if (!order) {
        throw new PaymentRequestError(
          409,
          "The associated order is no longer awaiting this payment."
        );
      }

      const now = new Date();
      const updatedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          paymentStatus: "verification_pending",
        },
        {
          $set: {
            paymentStatus: "rejected",
            verificationStatus: "rejected",
            rejectedAt: now,
            rejectionReason,
            adminVerificationNotes,
          },
          $push: {
            auditHistory: {
              actor: req.userId,
              actorRole: "admin",
              action: "rejected",
              previousStatus: "verification_pending",
              newStatus: "rejected",
              reason: rejectionReason,
              changedAt: now,
            },
          },
        },
        { new: true, session }
      );
      if (!updatedPayment) {
        throw new PaymentRequestError(
          409,
          "This payment request has already been reviewed."
        );
      }
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentRequest: payment._id,
          paymentStatus: "verification_pending",
          orderStatus: "payment_verification_pending",
        },
        {
          $set: {
            paymentStatus: "rejected",
            orderStatus: "payment_issue",
          },
        },
        { new: true, session }
      );
      if (!updatedOrder) {
        throw new PaymentRequestError(
          409,
          "The order status changed during payment rejection."
        );
      }
      rejectedPayment = updatedPayment;
    });

    return res.status(200).json({
      success: true,
      message: "Payment request rejected. The customer may submit a new reference.",
      payment: rejectedPayment,
    });
  } catch (error) {
    return sendPaymentError(error, res, next);
  }
};

module.exports = {
  getUpiConfiguration,
  submitUpiPaymentDetails,
  getCustomerPaymentHistory,
  getAdminPaymentStats,
  getAdminPayments,
  getAdminPaymentDetails,
  verifyUpiPayment,
  rejectUpiPayment,
  safeCustomerPayment,
};
