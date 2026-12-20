const mongoose = require("mongoose");
const Product = require("../models/Product");
const User = require("../models/user");
const asyncHandler = require("../utils/asyncHandler");

const getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).populate({
    path: "wishlist",
    match: { isActive: true },
    populate: { path: "seller", select: "name" },
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User account not found.",
    });
  }

  return res.status(200).json({
    success: true,
    products: user.wishlist.filter(Boolean),
  });
});

const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid product ID.",
    });
  }

  const product = await Product.findOne({
    _id: productId,
    isActive: true,
  }).populate("seller", "name");

  if (!product) {
    return res.status(404).json({
      success: false,
      message: "Product not found.",
    });
  }

  const user = await User.findByIdAndUpdate(
    req.userId,
    { $addToSet: { wishlist: product._id } },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User account not found.",
    });
  }

  return res.status(200).json({
    success: true,
    product,
  });
});

const removeFromWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid product ID.",
    });
  }

  const result = await User.updateOne(
    { _id: req.userId },
    { $pull: { wishlist: productId } }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({
      success: false,
      message: "User account not found.",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Product removed from wishlist.",
  });
});

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
