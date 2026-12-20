
const Order = require("../models/order");
const Product = require("../models/Product");
const mongoose = require("mongoose");
const asyncHandler = require("../utils/asyncHandler");
const {
  getUpiPaymentConfig,
  expireAbandonedUpiOrders,
} = require("../services/upiPaymentService");

const checkoutRequestIdPattern = /^[A-Za-z0-9_-]{16,100}$/;

function getCheckoutRequestId(req, required = false) {
  const requestId = req.get?.("Idempotency-Key") ||
    req.headers?.["idempotency-key"];
  if (
    (required && typeof requestId !== "string") ||
    (requestId !== undefined &&
      (typeof requestId !== "string" ||
        !checkoutRequestIdPattern.test(requestId.trim())))
  ) {
    return null;
  }
  return typeof requestId === "string" ? requestId.trim() : "";
}

async function getExistingIdempotentOrder(requestId, userId) {
  if (!requestId) return null;
  return Order.findOne({ checkoutRequestId: requestId, user: userId });
}

function sendIdempotentOrder(res, order) {
  return res.status(200).json({
    success: true,
    message: "This checkout request already created an order.",
    order,
  });
}

async function buildOrderItems(items) {
  const quantitiesByProduct = new Map();

  for (const item of items) {
    const productId = String(item.id || item._id || "");
    const quantity = Number(item.quantity);

    if (
      !mongoose.isValidObjectId(productId) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    ) {
      return { error: "One or more order items are invalid." };
    }

    const totalQuantity = (quantitiesByProduct.get(productId) || 0) + quantity;

    if (!Number.isSafeInteger(totalQuantity)) {
      return { error: "One or more order item quantities are invalid." };
    }

    quantitiesByProduct.set(productId, totalQuantity);
  }

  const orderItems = await Promise.all(
    [...quantitiesByProduct].map(async ([productId, quantity]) => {
      const product = await Product.findById(productId);

      if (!product || !product.isActive || product.stock < quantity) {
        return null;
      }

      const priceInPaise = Math.round(Number(product.price) * 100);

      if (!Number.isSafeInteger(priceInPaise) || priceInPaise < 0) {
        return null;
      }

      return {
        productId: String(product._id),
        seller: product.seller,
        name: product.name,
        price: priceInPaise / 100,
        quantity,
      };
    })
  );

  if (orderItems.some((item) => item === null)) {
    return {
      error: "One or more products are unavailable or have insufficient stock.",
    };
  }

  const totalPaise = orderItems.reduce(
    (total, item) => total + Math.round(item.price * 100) * item.quantity,
    0
  );

  if (!Number.isSafeInteger(totalPaise)) {
    return { error: "Order total is outside the supported payment range." };
  }

  return {
    orderItems,
    totalPaise,
    subtotal: totalPaise / 100,
  };
}

function getOrderAddress(body) {
  return {
    user: body.userId,
    customer: {
      fullName: body.fullName.trim(),
      phone: body.phone.trim(),
    },
    shippingAddress: {
      address: body.address.trim(),
      city: body.city.trim(),
      state: body.state.trim(),
      pincode: body.pincode.trim(),
    },
  };
}

const createOrder = asyncHandler(async (req, res) => {
  if (req.body.paymentMethod !== "cod") {
    return res.status(400).json({
      success: false,
      message: "Use the UPI QR checkout endpoint for online payments.",
    });
  }

  const checkoutRequestId = getCheckoutRequestId(req);
  if (checkoutRequestId === null) {
    return res.status(400).json({
      success: false,
      message: "The checkout idempotency key is invalid.",
    });
  }
  const existingOrder = await getExistingIdempotentOrder(
    checkoutRequestId,
    req.userId
  );
  if (existingOrder) return sendIdempotentOrder(res, existingOrder);

  const { orderItems, subtotal, error } = await buildOrderItems(req.body.items);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  let order;
  try {
    order = await Order.create({
      ...getOrderAddress({ ...req.body, userId: req.userId }),
      items: orderItems,
      subtotal,
      ...(checkoutRequestId && { checkoutRequestId }),
      paymentMethod: "cod",
      paymentStatus: "pending",
      orderStatus: "placed",
    });
  } catch (error) {
    if (error.code === 11000 && checkoutRequestId) {
      const duplicateOrder = await getExistingIdempotentOrder(
        checkoutRequestId,
        req.userId
      );
      if (duplicateOrder) return sendIdempotentOrder(res, duplicateOrder);
      return res.status(409).json({
        success: false,
        message: "This checkout request is already in use.",
      });
    }
    throw error;
  }

  res.status(201).json({
    success: true,
    message: "Order created successfully.",
    order,
  });
});

const createUpiOrder = asyncHandler(async (req, res) => {
  if (req.body.paymentMethod !== "upi_qr") {
    return res.status(400).json({
      success: false,
      message: "Payment method must be UPI QR.",
    });
  }

  const checkoutRequestId = getCheckoutRequestId(req, true);
  if (!checkoutRequestId) {
    return res.status(400).json({
      success: false,
      message: "A valid checkout idempotency key is required.",
    });
  }

  getUpiPaymentConfig();

  const previousOrder = await Order.findOne({ checkoutRequestId });
  if (previousOrder) {
    if (String(previousOrder.user) !== String(req.userId)) {
      return res.status(409).json({
        success: false,
        message: "This checkout request is already in use.",
      });
    }
    return sendIdempotentOrder(res, previousOrder);
  }

  const { orderItems, subtotal, totalPaise, error } = await buildOrderItems(req.body.items);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  if (totalPaise <= 0) {
    return res.status(400).json({
      success: false,
      message: "UPI payment requires an order total greater than zero.",
    });
  }

  try {
    const order = await Order.create({
      ...getOrderAddress({ ...req.body, userId: req.userId }),
      items: orderItems,
      subtotal,
      checkoutRequestId,
      paymentMethod: "upi_qr",
      paymentStatus: "pending",
      orderStatus: "awaiting_payment",
      paymentExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return res.status(201).json({
      success: true,
      message: "UPI order created. Submit the transaction reference after paying.",
      order,
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateOrder = await Order.findOne({
        checkoutRequestId,
        user: req.userId,
      });
      if (duplicateOrder) return sendIdempotentOrder(res, duplicateOrder);
      return res.status(409).json({
        success: false,
        message: "This checkout request is already in use.",
      });
    }
    throw error;
  }
});

const getOrders = asyncHandler(async (req, res) => {
  await expireAbandonedUpiOrders();
  const orders = await Order.find({
    user: req.userId,
  }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: orders.length,
    orders,
  });
});

const getOrderById = asyncHandler(async (req, res) => {
  await expireAbandonedUpiOrders();
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.userId,
  });

  if (!order) {
    return res.status(404).json({
      success: false,
      message: "Order not found.",
    });
  }

  res.status(200).json({
    success: true,
    order,
  });
});

const getSellerOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({
    "items.seller": req.userId,
    $or: [{ paymentMethod: "cod" }, { paymentStatus: "paid" }],
  }).sort({ createdAt: -1 });

  const sellerOrders = orders.map((order) => {
    const sellerItems = order.items.filter(
      (item) => String(item.seller) === String(req.userId)
    );

    const sellerSubtotal = sellerItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );

    return {
      ...order.toObject(),
      items: sellerItems,
      subtotal: sellerSubtotal,
    };
  });

  res.status(200).json({
    success: true,
    count: sellerOrders.length,
    orders: sellerOrders,
  });
});

const updateSellerOrderStatus = asyncHandler(async (req, res) => {
  const { orderId, productId } = req.params;
  const { orderStatus } = req.body;

  const allowedStatuses = [
    "confirmed",
    "shipped",
    "delivered",
    "cancelled",
  ];

  if (!allowedStatuses.includes(orderStatus)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order status.",
    });
  }

  const order = await Order.findOne({
    _id: orderId,
    "items.productId": productId,
    "items.seller": req.userId,
  });

  if (!order) {
    return res.status(404).json({
      success: false,
      message: "Order or product not found.",
    });
  }

  if (
    order.paymentMethod === "upi_qr" &&
    order.paymentStatus !== "paid"
  ) {
    return res.status(409).json({
      success: false,
      message: "This order cannot be fulfilled until its UPI payment is verified.",
    });
  }

  const item = order.items.find(
    (item) =>
      item.productId === productId &&
      String(item.seller) === String(req.userId)
  );

  if (!item) {
    return res.status(403).json({
      success: false,
      message: "You cannot update this product's order.",
    });
  }

  item.orderStatus = orderStatus;

  await order.save();

  const sellerItems = order.items.filter(
    (orderItem) => String(orderItem.seller) === String(req.userId)
  );
  const sellerSubtotal = sellerItems.reduce(
    (total, orderItem) => total + orderItem.price * orderItem.quantity,
    0
  );

  res.status(200).json({
    success: true,
    message: "Order status updated successfully.",
    order: {
      ...order.toObject(),
      items: sellerItems,
      subtotal: sellerSubtotal,
    },
  });
});

module.exports = {
  createOrder,
  createUpiOrder,
  getOrders,
  getOrderById,
  getSellerOrders,
  updateSellerOrderStatus,
};
