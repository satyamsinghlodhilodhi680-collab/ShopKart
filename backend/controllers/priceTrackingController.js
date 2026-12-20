const mongoose = require("mongoose");
const Product = require("../models/Product");
const User = require("../models/user");
const asyncHandler = require("../utils/asyncHandler");
const MAX_TRACKED_PRODUCTS = 50;

const getPriceHistory = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  const product = await Product.findOne(
    { _id: productId, isActive: true },
    "price priceHistory"
  );
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  return res.status(200).json({
    success: true,
    currentPrice: product.price,
    history: product.priceHistory || [],
    historyStartedAt: product.priceHistory?.[0]?.recordedAt || null,
    historyMessage: product.priceHistory?.length
      ? ""
      : "Price history tracking has not recorded a price change for this product yet.",
  });
});

const getTrackedProducts = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).populate({
    path: "trackedProducts.product",
    match: { isActive: true },
    select: "name image price stock",
  });
  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  const trackedProducts = user.trackedProducts
    .filter((entry) => entry.product)
    .map((entry) => ({
      product: entry.product,
      targetPrice: entry.targetPrice,
      isTargetReached:
        entry.targetPrice !== null &&
        entry.targetPrice !== undefined &&
        entry.product.price <= entry.targetPrice,
      trackedAt: entry.createdAt,
    }));

  return res.status(200).json({ success: true, trackedProducts });
});

const trackProduct = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const body = req.body || {};
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }
  if (Object.keys(body).some((field) => field !== "targetPrice")) {
    return res.status(400).json({ success: false, message: "Only targetPrice can be set." });
  }

  const targetPrice = body.targetPrice;
  if (
    targetPrice !== undefined &&
    targetPrice !== null &&
    (
      typeof targetPrice !== "number" ||
      !Number.isFinite(targetPrice) ||
      targetPrice < 0 ||
      Math.round(targetPrice * 100) !== targetPrice * 100
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Target price must be a non-negative rupee amount with at most two decimals, or null.",
    });
  }

  const product = await Product.findOne({ _id: productId, isActive: true }, "price");
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  let tracked = user.trackedProducts.find(
    (entry) => String(entry.product) === productId
  );
  if (tracked) {
    tracked.targetPrice = targetPrice ?? null;
  } else {
    if (user.trackedProducts.length >= MAX_TRACKED_PRODUCTS) {
      return res.status(400).json({
        success: false,
        message: `You can track up to ${MAX_TRACKED_PRODUCTS} products.`,
      });
    }
    user.trackedProducts.push({
      product: productId,
      targetPrice: targetPrice ?? null,
    });
  }
  await user.save();

  return res.status(200).json({
    success: true,
    message: "Price tracking saved.",
    currentPrice: product.price,
    targetPrice: targetPrice ?? null,
    isTargetReached:
      targetPrice !== undefined &&
      targetPrice !== null &&
      product.price <= targetPrice,
  });
});

const untrackProduct = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }

  const result = await User.updateOne(
    { _id: req.userId },
    { $pull: { trackedProducts: { product: productId } } }
  );
  if (result.matchedCount === 0) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  return res.status(200).json({ success: true, message: "Price tracking removed." });
});

module.exports = {
  getPriceHistory,
  getTrackedProducts,
  trackProduct,
  untrackProduct,
  MAX_TRACKED_PRODUCTS,
};
