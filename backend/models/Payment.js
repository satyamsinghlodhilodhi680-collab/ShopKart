const mongoose = require("mongoose");

const paymentAuditSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorRole: {
      type: String,
      enum: ["customer", "admin"],
      required: true,
    },
    action: {
      type: String,
      enum: ["submitted", "verified", "rejected"],
      required: true,
    },
    previousStatus: {
      type: String,
      required: true,
    },
    newStatus: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ["upi_qr"],
      default: "upi_qr",
      required: true,
    },
    transactionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    transactionIdNormalized: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      unique: true,
    },
    expectedAmount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    submittedAmount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    currency: {
      type: String,
      enum: ["INR"],
      default: "INR",
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["verification_pending", "verified", "rejected", "expired"],
      default: "verification_pending",
      required: true,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected", "expired"],
      default: "pending",
      required: true,
    },
    paymentSubmittedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    adminVerificationNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
      select: false,
    },
    attemptNumber: {
      type: Number,
      min: 1,
      required: true,
    },
    auditHistory: {
      type: [paymentAuditSchema],
      default: [],
    },
  },
  { timestamps: true }
);

paymentSchema.index(
  { order: 1 },
  {
    unique: true,
    partialFilterExpression: { paymentStatus: "verification_pending" },
    name: "pending_upi_payment_per_order",
  }
);
paymentSchema.index({ paymentStatus: 1, paymentSubmittedAt: -1 });
paymentSchema.index({ order: 1, attemptNumber: -1 });

module.exports = mongoose.model("Payment", paymentSchema);
