
const User = require("../models/user");
const Order = require("../models/order");
const Product = require("../models/Product");
const { getDefaultUtcDateRange, parseUtcDateRange } = require("../utils/dateRange");
const { eligibleOrderMatch } = require("../utils/orderAnalytics");

const getAdminStats = async (req, res, next) => {
  try {
    const parsedRange = parseUtcDateRange(req.query);
    if (parsedRange.error) {
      return res.status(400).json({
        success: false,
        message: parsedRange.error,
      });
    }
    const range = parsedRange.range || getDefaultUtcDateRange();

    const [
      totalUsers,
      totalSellers,
      totalProducts,
      totalOrders,
      salesByDay,
      [inventory = { activeProducts: 0, unitsAvailable: 0, lowStockProducts: 0 }],
    ] = await Promise.all([
      User.countDocuments({ role: "customer" }),
      User.countDocuments({ role: "seller" }),
      Product.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([
        {
          $match: {
            ...eligibleOrderMatch({
              createdAt: { $gte: range.start, $lte: range.end },
            }),
          },
        },
        { $unwind: "$items" },
        { $match: { "items.orderStatus": { $ne: "cancelled" } } },
        {
          $group: {
            _id: {
              date: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: "$createdAt",
                  timezone: "UTC",
                },
              },
              orderId: "$_id",
            },
            orderedUnits: { $sum: "$items.quantity" },
            placedOrderValue: {
              $sum: { $multiply: ["$items.price", "$items.quantity"] },
            },
          },
        },
        {
          $group: {
            _id: "$_id.date",
            orderCount: { $sum: 1 },
            orderedUnits: { $sum: "$orderedUnits" },
            placedOrderValue: { $sum: "$placedOrderValue" },
          },
        },
        {
          $project: {
            _id: 1,
            orderCount: 1,
            orderedUnits: 1,
            placedOrderValue: 1,
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            activeProducts: { $sum: 1 },
            unitsAvailable: { $sum: "$stock" },
            lowStockProducts: {
              $sum: { $cond: [{ $lte: ["$stock", 5] }, 1, 0] },
            },
          },
        },
        { $project: { _id: 0, activeProducts: 1, unitsAvailable: 1, lowStockProducts: 1 } },
      ]),
    ]);
    const salesByDate = new Map(salesByDay.map((record) => [record._id, record]));
    const dailySales = [];
    const day = new Date(range.start);
    for (let index = 0; index < (range.days || 30); index += 1) {
      const date = day.toISOString().slice(0, 10);
      const record = salesByDate.get(date);
      dailySales.push({
        date,
        orders: Number(record?.orderCount || 0),
        orderedUnits: Number(record?.orderedUnits || 0),
        placedOrderValue: Number(record?.placedOrderValue || 0),
      });
      day.setUTCDate(day.getUTCDate() + 1);
    }

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalSellers,
        totalProducts,
        totalOrders,
        eligibleOrders: dailySales.reduce((sum, item) => sum + item.orders, 0),
        analytics: {
          from: range.from,
          to: range.to,
          timezone: "UTC",
          orders: dailySales.reduce((sum, item) => sum + item.orders, 0),
          orderedUnits: dailySales.reduce(
            (sum, item) => sum + item.orderedUnits,
            0
          ),
          placedOrderValue: dailySales.reduce(
            (sum, item) => sum + item.placedOrderValue,
            0
          ),
          dailySales,
        },
        inventory: {
          activeProducts: Number(inventory.activeProducts || 0),
          unitsAvailable: Number(inventory.unitsAvailable || 0),
          lowStockProducts: Number(inventory.lowStockProducts || 0),
          lowStockThreshold: 5,
        },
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
