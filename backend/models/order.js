
const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
    },
    seller: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
},

orderStatus: {
  type: String,
  enum: ["placed", "confirmed", "shipped", "delivered", "cancelled"],
  default: "placed",
},
    name: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {

    user: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: false,
  index: true,
},
    customer: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
    },
    shippingAddress: {
      address: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "Order must contain at least one item",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    checkoutRequestId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    paymentMethod: {
      type: String,
      enum: ["cod", "upi_qr", "razorpay"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: [
        "pending",
        "verification_pending",
        "paid",
        "rejected",
        "expired",
        "failed",
      ],
      default: "pending",
    },
    paymentRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },
    paymentAttemptCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentExpiresAt: {
      type: Date,
      default: null,
    },
    razorpayOrderId: {
      type: String,
      index: true,
      unique: true,
      sparse: true,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
    },
    orderStatus: {
      type: String,
      enum: [
        "awaiting_payment",
        "payment_verification_pending",
        "payment_issue",
        "expired",
        "pending_payment",
        "placed",
        "confirmed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "placed",
    },
  },
  { timestamps: true }
);

orderSchema.index({
  paymentMethod: 1,
  paymentStatus: 1,
  orderStatus: 1,
  paymentExpiresAt: 1,
});

module.exports = mongoose.model("Order", orderSchema);
