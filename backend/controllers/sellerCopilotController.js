const mongoose = require("mongoose");
const Order = require("../models/order");
const Product = require("../models/Product");
const { generateGeminiJson } = require("../services/geminiService");
const { parseUtcDateRange } = require("../utils/dateRange");
const { eligibleOrderMatch } = require("../utils/orderAnalytics");

const LOW_STOCK_THRESHOLD = 5;
const MAX_SELLER_PRODUCTS = 200;

async function getSellerSnapshot(sellerId, selectedRange = null) {
  const now = new Date();
  const currentStart = new Date(now);
  currentStart.setDate(currentStart.getDate() - 30);
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - 30);

  const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
  const [products, totalProducts] = await Promise.all([
    Product.find({ seller: sellerId })
      .select("name description price stock category isActive")
      .sort({ createdAt: -1 })
      .limit(MAX_SELLER_PRODUCTS),
    Product.countDocuments({ seller: sellerId }),
  ]);
  const [rollingOrderAnalytics = { totals: [], products: [] }] =
    await Order.aggregate([
      {
        $match: eligibleOrderMatch({
          createdAt: { $gte: previousStart, $lte: now },
          "items.seller": sellerObjectId,
        }),
      },
      { $unwind: "$items" },
      {
        $match: {
          "items.seller": sellerObjectId,
          "items.orderStatus": { $ne: "cancelled" },
        },
      },
      {
        $addFields: {
          analyticsWindow: {
            $cond: [
              { $gte: ["$createdAt", currentStart] },
              "current",
              "previous",
            ],
          },
        },
      },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: { window: "$analyticsWindow", orderId: "$_id" },
                orderedUnits: { $sum: "$items.quantity" },
                placedOrderValue: {
                  $sum: { $multiply: ["$items.price", "$items.quantity"] },
                },
              },
            },
            {
              $group: {
                _id: "$_id.window",
                orders: { $sum: 1 },
                orderedUnits: { $sum: "$orderedUnits" },
                placedOrderValue: { $sum: "$placedOrderValue" },
              },
            },
          ],
          products: [
            {
              $match: {
                "items.productId": {
                  $in: products.map((product) => String(product._id)),
                },
              },
            },
            {
              $group: {
                _id: {
                  window: "$analyticsWindow",
                  productId: "$items.productId",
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
                _id: {
                  window: "$_id.window",
                  productId: "$_id.productId",
                },
                orders: { $sum: 1 },
                orderedUnits: { $sum: "$orderedUnits" },
                placedOrderValue: { $sum: "$placedOrderValue" },
              },
            },
          ],
        },
      },
    ]);

  const productStats = new Map(
    products.map((product) => [
      String(product._id),
      { productId: String(product._id), orderedUnits: 0, placedOrderValue: 0 },
    ])
  );
  const totals = {
    current: { orders: 0, orderedUnits: 0, placedOrderValue: 0 },
    previous: { orders: 0, orderedUnits: 0, placedOrderValue: 0 },
  };
  for (const record of rollingOrderAnalytics.totals || []) {
    if (!Object.hasOwn(totals, record._id)) continue;
    totals[record._id] = {
      orders: Number(record.orders || 0),
      orderedUnits: Number(record.orderedUnits || 0),
      placedOrderValue: Number(record.placedOrderValue || 0),
    };
  }
  for (const record of rollingOrderAnalytics.products || []) {
    const stats = productStats.get(String(record._id.productId));
    if (!stats || record._id.window !== "current") continue;
    stats.orderedUnits = Number(record.orderedUnits || 0);
    stats.placedOrderValue = Number(record.placedOrderValue || 0);
  }

  const productData = products.map((product) => ({
    productId: String(product._id),
    name: product.name,
    description: product.description,
    category: product.category,
    currentPrice: Number(product.price),
    stock: Number(product.stock),
    isActive: Boolean(product.isActive),
    current30Days: productStats.get(String(product._id)),
  }));
  const lowStockProducts = productData.filter(
    (product) => product.isActive && product.stock <= LOW_STOCK_THRESHOLD
  );

  const analytics = {
    period:
      "Rolling 30-day windows, based on eligible placed orders and non-cancelled lines",
    current30Days: totals.current,
    previous30Days: totals.previous,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
    lowStockProducts,
    products: productData,
    totalProducts,
    cappedProductInventory: products.length === MAX_SELLER_PRODUCTS,
    valueDisclaimer:
      "Placed order value is based on stored order lines; it is not a payment-settlement or profit figure.",
  };

  if (selectedRange) {
    const records = await Order.aggregate([
      {
        $match: {
          ...eligibleOrderMatch({
            createdAt: { $gte: selectedRange.start, $lte: selectedRange.end },
            "items.seller": sellerObjectId,
          }),
        },
      },
      { $unwind: "$items" },
      {
        $match: {
          "items.seller": sellerObjectId,
          "items.orderStatus": { $ne: "cancelled" },
        },
      },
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
    ]);
    const byDate = new Map(records.map((record) => [record._id, record]));
    const dailySales = [];
    const day = new Date(selectedRange.start);
    for (let index = 0; index < selectedRange.days; index += 1) {
      const date = day.toISOString().slice(0, 10);
      const record = byDate.get(date);
      dailySales.push({
        date,
        orders: Number(record?.orderCount || 0),
        orderedUnits: Number(record?.orderedUnits || 0),
        placedOrderValue: Number(record?.placedOrderValue || 0),
      });
      day.setUTCDate(day.getUTCDate() + 1);
    }
    analytics.selectedRange = {
      from: selectedRange.from,
      to: selectedRange.to,
      timezone: "UTC",
      orders: dailySales.reduce((sum, item) => sum + item.orders, 0),
      orderedUnits: dailySales.reduce((sum, item) => sum + item.orderedUnits, 0),
      placedOrderValue: dailySales.reduce(
        (sum, item) => sum + item.placedOrderValue,
        0
      ),
      dailySales,
    };
  }

  return { analytics };
}

const getCopilotAnalytics = async (req, res, next) => {
  try {
    const { range, error } = parseUtcDateRange(req.query);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    const snapshot = await getSellerSnapshot(req.userId, range);
    return res.status(200).json({ success: true, ...snapshot });
  } catch (error) {
    return next(error);
  }
};

const generateCopilotInsights = async (req, res, next) => {
  try {
    const { analytics } = await getSellerSnapshot(req.userId);
    const insightData = {
      ...analytics,
      products: analytics.products.map(({ description, ...product }) => product),
    };
    const result = await generateGeminiJson(
      "You are a seller business assistant. Use only the supplied seller-owned product, inventory, and order data. " +
        "Do not invent demand, competitors, reviews, costs, or facts. Give concise evidence-based suggestions. " +
        'Return JSON: {"insights":[{"text":"...","evidence":"..."}], ' +
        '"pricingSuggestions":[{"productId":"...","suggestedPrice":0,"rationale":"..."}]}. ' +
        "Prices are suggestions only and must never be applied automatically. " +
        JSON.stringify(insightData)
    );

    if (
      !Array.isArray(result.insights) ||
      !Array.isArray(result.pricingSuggestions)
    ) {
      return res.status(502).json({
        success: false,
        message: "The AI provider returned an unusable insight response.",
      });
    }

    const ownedProductIds = new Set(analytics.products.map((product) => product.productId));
    const insights = result.insights
      .filter(
        (item) =>
          typeof item?.text === "string" &&
          typeof item?.evidence === "string"
      )
      .slice(0, 5)
      .map((item) => ({
        text: item.text.slice(0, 500),
        evidence: item.evidence.slice(0, 300),
      }));
    const pricingSuggestions = result.pricingSuggestions
      .filter(
        (item) =>
          ownedProductIds.has(String(item?.productId)) &&
          Number.isFinite(Number(item?.suggestedPrice)) &&
          Number(item.suggestedPrice) >= 0 &&
          typeof item?.rationale === "string"
      )
      .slice(0, 20)
      .map((item) => ({
        productId: String(item.productId),
        suggestedPrice: Number(item.suggestedPrice),
        rationale: item.rationale.slice(0, 500),
      }));

    return res.status(200).json({
      success: true,
      insights,
      pricingSuggestions,
      disclaimer:
        "AI-generated suggestions can be wrong. Check the linked data and approve any changes yourself.",
    });
  } catch (error) {
    return next(error);
  }
};

const suggestProductDescription = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const product = await Product.findOne({
      _id: req.params.productId,
      seller: req.userId,
    }).select("name description specifications category");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your seller account.",
      });
    }

    const result = await generateGeminiJson(
      "Suggest a concise product description using only these seller-provided facts. " +
        "Do not add unprovided materials, performance, compatibility, warranty, or certification claims. " +
        'Return JSON with one string field "description". The seller must review before use. ' +
        JSON.stringify({
          name: product.name,
          description: product.description,
          specifications: product.specifications,
          category: product.category,
        })
    );

    if (typeof result.description !== "string" || !result.description.trim()) {
      return res.status(502).json({
        success: false,
        message: "The AI provider returned no usable description.",
      });
    }

    return res.status(200).json({
      success: true,
      suggestion: result.description.trim().slice(0, 2000),
      disclaimer:
        "Review this AI-generated draft for accuracy before using it. It has not changed your product listing.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCopilotAnalytics,
  generateCopilotInsights,
  suggestProductDescription,
};
