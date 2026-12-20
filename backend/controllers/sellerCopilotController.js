const mongoose = require("mongoose");
const Order = require("../models/order");
const Product = require("../models/Product");
const { generateGeminiJson } = require("../services/geminiService");

const LOW_STOCK_THRESHOLD = 5;
const MAX_SELLER_PRODUCTS = 200;

async function getSellerSnapshot(sellerId) {
  const now = new Date();
  const currentStart = new Date(now);
  currentStart.setDate(currentStart.getDate() - 30);
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - 30);

  const [products, orders] = await Promise.all([
    Product.find({ seller: sellerId })
      .select("name description price stock category isActive")
      .sort({ createdAt: -1 })
      .limit(MAX_SELLER_PRODUCTS),
    Order.find({
      "items.seller": sellerId,
      orderStatus: { $nin: ["pending_payment", "cancelled"] },
      createdAt: { $gte: previousStart },
    })
      .select("items createdAt orderStatus paymentStatus")
      .sort({ createdAt: -1 })
      .limit(1000),
  ]);

  const productIds = new Set(products.map((product) => String(product._id)));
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
  const orderIdsByWindow = { current: new Set(), previous: new Set() };

  for (const order of orders) {
    if (
      order.orderStatus === "pending_payment" ||
      order.orderStatus === "cancelled" ||
      order.paymentStatus === "failed"
    ) {
      continue;
    }

    const createdAt = new Date(order.createdAt);
    const windowName =
      createdAt >= currentStart ? "current" : createdAt >= previousStart ? "previous" : null;
    if (!windowName) continue;

    for (const item of order.items || []) {
      const productId = String(item.productId);
      if (
        String(item.seller) !== String(sellerId) ||
        !productIds.has(productId)
      ) {
        continue;
      }

      const units = Number(item.quantity);
      const value = Number(item.price) * units;
      if (!Number.isSafeInteger(units) || units < 1 || !Number.isFinite(value)) {
        continue;
      }

      totals[windowName].orderedUnits += units;
      totals[windowName].placedOrderValue += value;
      orderIdsByWindow[windowName].add(String(order._id));
      const stats = productStats.get(productId);
      stats.orderedUnits += units;
      stats.placedOrderValue += value;
    }
  }

  for (const windowName of ["current", "previous"]) {
    totals[windowName].orders = orderIdsByWindow[windowName].size;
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

  return {
    analytics: {
      period: "Rolling 30-day windows, based on non-cancelled placed orders",
      current30Days: totals.current,
      previous30Days: totals.previous,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      lowStockProducts,
      products: productData,
      cappedProductInventory: products.length === MAX_SELLER_PRODUCTS,
      cappedOrderHistory: orders.length === 1000,
      valueDisclaimer:
        "Placed order value is based on stored order lines; it is not a payment-settlement or profit figure.",
    },
  };
}

const getCopilotAnalytics = async (req, res, next) => {
  try {
    const snapshot = await getSellerSnapshot(req.userId);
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
