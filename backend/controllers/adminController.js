
const User = require("../models/user");
const Order = require("../models/order");
const Product = require("../models/Product");

const getAdminStats = async (req, res, next) => {
  try {
 const [
  totalUsers,
  totalSellers,
  totalProducts,
  totalOrders,
] = await Promise.all([
  User.countDocuments({ role: "customer" }),
  User.countDocuments({ role: "seller" }),
  Product.countDocuments(),
  Order.countDocuments(),
]);

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalSellers,
       totalProducts,
        totalOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

const getAllProducts = async (req, res, next) => {
  try {
    const products = await Product.find()
      .populate("seller", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
};

const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .populate("items.seller", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};
module.exports = {
  getAdminStats,
  getAllUsers,
  getAllProducts,
  getAllOrders,
};
