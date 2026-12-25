
const Product = require("../models/Product");
const Order = require("../models/order");
const mongoose = require("mongoose");
const { generateGeminiJson } = require("../services/geminiService");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PRODUCT_FIELD_LIMITS = {
  name: 160,
  brand: 100,
  description: 5000,
  category: 100,
  specifications: 2000,
  warranty: 200,
  returnPolicy: 1000,
  image: 2048,
};

function validateSellerProductInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "A product object is required.";
  }

  const stringFields = [
    "name",
    "brand",
    "description",
    "category",
    "specifications",
    "warranty",
    "returnPolicy",
    "image",
  ];

  for (const field of stringFields) {
    const value = body[field];
    if (value === undefined) {
      if (!partial && ["name", "description", "category"].includes(field)) {
        return `${field} is required.`;
      }
      continue;
    }

    if (
      typeof value !== "string" ||
      value.length > PRODUCT_FIELD_LIMITS[field] ||
      (["name", "description", "category"].includes(field) && !value.trim())
    ) {
      return `${field} must be a non-empty string of ${PRODUCT_FIELD_LIMITS[field]} characters or fewer.`;
    }
  }

  if (body.price !== undefined || !partial) {
    const price = Number(body.price);
    if (
      body.price === "" ||
      !Number.isFinite(price) ||
      price < 0 ||
      Math.round(price * 100) / 100 !== price
    ) {
      return "Price must be a non-negative amount with at most two decimal places.";
    }
  }

  if (body.stock !== undefined) {
    const stock = Number(body.stock);
    if (body.stock === "" || !Number.isSafeInteger(stock) || stock < 0) {
      return "Stock must be a non-negative whole number.";
    }
  }

  if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
    return "Product status must be active or inactive.";
  }

  if (body.image !== undefined && body.image !== "") {
    try {
      const imageUrl = new URL(body.image);
      if (!["http:", "https:"].includes(imageUrl.protocol)) {
        return "Image must be a valid HTTP or HTTPS URL.";
      }
    } catch {
      return "Image must be a valid HTTP or HTTPS URL.";
    }
  }

  return null;
}

const createProduct = async (req, res, next) => {
  try {
    const validationError = validateSellerProductInput(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const {
      name,
      brand,
      description,
      specifications,
      warranty,
      returnPolicy,
      price,
      category,
      image,
      stock,
      isActive,
    } = req.body;

    const product = await Product.create({
      name,
      brand,
      description,
      specifications,
      warranty,
      returnPolicy,
      price,
      category,
      image: image || "",
      stock: stock ?? 0,
      isActive: isActive ?? true,
      seller: req.userId,
      priceHistory: [{ price: Number(price), recordedAt: new Date() }],
    });

    const productResponse = product.toObject();
    delete productResponse.priceHistory;

    res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product: productResponse,
    });
  } catch (error) {
    next(error);
  }
};

const getMyProductById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      seller: req.userId,
    }).select("-priceHistory");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your seller account.",
      });
    }

    return res.status(200).json({ success: true, product });
  } catch (error) {
    return next(error);
  }
};


const getMyProducts = async (req, res, next) => {
  try {
    const products = await Product.find({
      seller: req.userId,
    })
      .select("-priceHistory")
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

const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validationError = validateSellerProductInput(req.body, {
      partial: true,
    });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const {
      name,
      brand,
      description,
      specifications,
      warranty,
      returnPolicy,
      price,
      category,
      image,
      stock,
      isActive,
    } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found or you are not authorized to update it.",
      });
    }
    const product = await Product.findOne({
      _id: id,
      seller: req.userId,
    }).select("+priceHistory");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or you are not authorized to update it.",
      });
    }

    if (name !== undefined) product.name = name;
    if (brand !== undefined) product.brand = brand;
    if (description !== undefined) product.description = description;
    if (specifications !== undefined) product.specifications = specifications;
    if (warranty !== undefined) product.warranty = warranty;
    if (returnPolicy !== undefined) product.returnPolicy = returnPolicy;
    if (price !== undefined && Number(price) !== product.price) {
      const recordedAt = new Date();
      if (product.priceHistory.length === 0) {
        product.priceHistory.push({ price: product.price, recordedAt });
      }
      product.price = price;
      product.priceHistory.push({ price: Number(price), recordedAt });
      if (product.priceHistory.length > 500) {
        product.priceHistory.splice(0, product.priceHistory.length - 500);
      }
    }
    if (category !== undefined) product.category = category;
    if (image !== undefined) product.image = image;
    if (stock !== undefined) product.stock = stock;
    if (isActive !== undefined) product.isActive = isActive;

    await product.save();

    const productResponse = product.toObject();
    delete productResponse.priceHistory;

    res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product: productResponse,
    });
  } catch (error) {
    next(error);
  }
};


const deleteProduct = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found or you are not authorized to delete it.",
      });
    }

    const product = await Product.findOneAndDelete({
      _id: req.params.id,
      seller: req.userId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or you are not authorized to delete it.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};


const getAllActiveProducts = async (req, res, next) => {
  try {
    const stringParams = [
      "search",
      "category",
      "minPrice",
      "maxPrice",
      "rating",
      "minRating",
      "maxRating",
      "inStock",
      "sort",
      "page",
      "limit",
    ];
    const params = {};

    for (const key of stringParams) {
      const value = req.query[key];

      if (value !== undefined && typeof value !== "string") {
        return res.status(400).json({
          success: false,
          message: `Invalid ${key} parameter.`,
        });
      }

      params[key] = value?.trim();
    }

    if (params.search && params.search.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Search text must be 100 characters or fewer.",
      });
    }

    const filter = { isActive: true };

    if (params.search) {
      const search = new RegExp(escapeRegex(params.search), "i");
      filter.$or = [
        { name: search },
        { brand: search },
        { description: search },
        { specifications: search },
        { category: search },
      ];
    }

    if (params.category) {
      filter.category = params.category;
    }

    const ratingFilter = {};
    for (const key of ["rating", "minRating", "maxRating"]) {
      if (params[key] === undefined || params[key] === "") continue;
      const rating = Number(params[key]);
      if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${key} parameter; rating must be between 0 and 5.`,
        });
      }
      if (key === "rating") ratingFilter.$eq = rating;
      if (key === "minRating") ratingFilter.$gte = rating;
      if (key === "maxRating") ratingFilter.$lte = rating;
    }

    if (
      ratingFilter.$gte !== undefined &&
      ratingFilter.$lte !== undefined &&
      ratingFilter.$gte > ratingFilter.$lte
    ) {
      return res.status(400).json({
        success: false,
        message: "Minimum rating cannot exceed maximum rating.",
      });
    }
    if (Object.keys(ratingFilter).length) {
      filter.averageRating = ratingFilter;
    }

    for (const key of ["minPrice", "maxPrice"]) {
      if (params[key] !== undefined && params[key] !== "") {
        const price = Number(params[key]);

        if (!Number.isFinite(price) || price < 0) {
          return res.status(400).json({
            success: false,
            message: `Invalid ${key} parameter.`,
          });
        }

        filter.price = filter.price || {};
        filter.price[key === "minPrice" ? "$gte" : "$lte"] = price;
      }
    }

    if (
      filter.price?.$gte !== undefined &&
      filter.price?.$lte !== undefined &&
      filter.price.$gte > filter.price.$lte
    ) {
      return res.status(400).json({
        success: false,
        message: "Minimum price cannot exceed maximum price.",
      });
    }

    if (params.inStock !== undefined && params.inStock !== "") {
      if (!["true", "false"].includes(params.inStock)) {
        return res.status(400).json({
          success: false,
          message: "Invalid inStock parameter.",
        });
      }

      if (params.inStock === "true") {
        filter.stock = { $gt: 0 };
      } else {
        filter.stock = { $lte: 0 };
      }
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      "price-asc": { price: 1, createdAt: -1 },
      "price-desc": { price: -1, createdAt: -1 },
      rating: { averageRating: -1, numReviews: -1, createdAt: -1 },
    };
    const sort = params.sort || "newest";

    if (!sortOptions[sort] && sort !== "popular") {
      return res.status(400).json({
        success: false,
        message: "Invalid sort parameter.",
      });
    }

    const parsePositiveInteger = (value, fallback, maximum) => {
      if (value === undefined || value === "") return fallback;
      if (!/^\d+$/.test(value)) return null;

      const number = Number(value);
      return number > 0 && number <= maximum ? number : null;
    };
    const page = parsePositiveInteger(params.page, 1, 1_000_000);
    const limit = parsePositiveInteger(params.limit, 24, 100);

    if (!page || !limit) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers; limit cannot exceed 100.",
      });
    }

    if (sort === "popular") {
      const pipeline = [
        {
          $match: {
            orderStatus: {
              $nin: [
                "awaiting_payment",
                "payment_verification_pending",
                "payment_issue",
                "expired",
                "pending_payment",
                "cancelled",
              ],
            },
            $or: [
              { paymentMethod: "cod", paymentStatus: { $ne: "failed" } },
              { paymentStatus: "paid" },
            ],
          },
        },
        { $unwind: "$items" },
        { $match: { "items.orderStatus": { $ne: "cancelled" } } },
        {
          $group: {
            _id: "$items.productId",
            popularity: { $sum: "$items.quantity" },
          },
        },
        {
          $lookup: {
            from: Product.collection.name,
            let: { productId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: [{ $toString: "$_id" }, "$$productId"] },
                      { $eq: ["$isActive", true] },
                    ],
                  },
                },
              },
              { $match: filter },
            ],
            as: "product",
          },
        },
        { $unwind: "$product" },
        {
          $facet: {
            products: [
              { $sort: { popularity: -1, "product.createdAt": -1 } },
              { $skip: (page - 1) * limit },
              { $limit: limit },
              { $replaceRoot: { newRoot: "$product" } },
            ],
            metadata: [{ $count: "total" }],
          },
        },
      ];
      const [result = { products: [], metadata: [] }] = await Order.aggregate(pipeline);
      let products = result.products || [];
      let count = result.metadata?.[0]?.total || 0;
      const popularityAvailable = count > 0;
      if (!popularityAvailable) {
        let fallbackQuery = Product.find(filter).sort({ createdAt: -1 });
        fallbackQuery = fallbackQuery.skip((page - 1) * limit).limit(limit);
        products = await fallbackQuery;
        count = await Product.countDocuments(filter);
      }
      return res.status(200).json({
        success: true,
        count,
        products,
        popularityAvailable,
        ...(!popularityAvailable && {
          recommendationNote:
            "No qualifying sales data is available; showing newest matching products instead.",
        }),
        pagination: {
          page,
          limit,
          pages: Math.ceil(count / limit),
        },
      });
    }

    let productsQuery = Product.find(filter)
      .populate("seller", "name")
      .sort(sortOptions[sort])
      .skip((page - 1) * limit)
      .limit(limit);

    const products = await productsQuery;
    const count = await Product.countDocuments(filter);

    return res.status(200).json({
      success: true,
      count,
      products,
      pagination: {
        page,
        limit,
        pages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getRelatedProducts = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const source = await Product.findOne({ _id: id, isActive: true }).select(
      "name brand description specifications category"
    );
    if (!source) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const tokens = [
      source.name,
      source.brand,
      source.specifications,
      source.description,
    ]
      .join(" ")
      .toLocaleLowerCase()
      .match(/[a-z0-9]{4,}/g) || [];
    const uniqueTokens = [...new Set(tokens)].slice(0, 8);
    const similarityClauses = uniqueTokens.map((token) => {
      const expression = new RegExp(escapeRegex(token), "i");
      return {
        $or: [
          { name: expression },
          { brand: expression },
          { description: expression },
          { specifications: expression },
        ],
      };
    });
    const relatedFilter = {
      _id: { $ne: id },
      isActive: true,
      stock: { $gt: 0 },
      $or: [
        { category: source.category },
        ...similarityClauses,
      ],
    };
    const candidates = await Product.find(relatedFilter)
      .select("name brand description specifications warranty price category image stock isActive createdAt averageRating numReviews")
      .sort({ createdAt: -1 })
      .limit(60);

    const sourceText = [
      source.name,
      source.brand,
      source.specifications,
      source.description,
    ]
      .join(" ")
      .toLocaleLowerCase();
    const products = candidates
      .map((product) => {
        const candidateText = [
          product.name,
          product.brand,
          product.specifications,
          product.description,
        ]
          .join(" ")
          .toLocaleLowerCase();
        const sharedAttributes = uniqueTokens.filter(
          (token) => sourceText.includes(token) && candidateText.includes(token)
        ).length;
        const score =
          (product.category === source.category ? 4 : 0) + sharedAttributes;
        return { product, score };
      })
      .sort(
        (left, right) =>
          right.score - left.score ||
          new Date(right.product.createdAt || 0) -
            new Date(left.product.createdAt || 0)
      )
      .slice(0, 8)
      .map(({ product }) => product);

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    return next(error);
  }
};

const getActiveProductById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true,
    }).populate("seller", "name");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

const getRecentlyViewedProducts = async (req, res, next) => {
  try {
    const rawIds = req.query.ids;
    if (rawIds === undefined || rawIds === "") {
      return res.status(200).json({ success: true, products: [] });
    }

    if (typeof rawIds !== "string") {
      return res.status(400).json({
        success: false,
        message: "Provide up to eight product IDs.",
      });
    }

    const productIds = rawIds.split(",").map((id) => id.trim());
    if (
      productIds.length > 8 ||
      productIds.some(
        (id) => !/^[a-f\d]{24}$/i.test(id) || !mongoose.isValidObjectId(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide up to eight valid product IDs.",
      });
    }

    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    }).select(
      "_id name brand price category image stock averageRating numReviews createdAt"
    );
    const productsById = new Map(
      products.map((product) => [String(product._id).toLowerCase(), product])
    );

    return res.status(200).json({
      success: true,
      products: productIds
        .map((id) => productsById.get(id.toLowerCase()))
        .filter(Boolean),
    });
  } catch (error) {
    return next(error);
  }
};

const getActiveProductCategories = async (req, res, next) => {
  try {
    const categories = await Product.distinct("category", { isActive: true });

    return res.status(200).json({
      success: true,
      categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    });
  } catch (error) {
    next(error);
  }
};

const compareActiveProducts = async (req, res, next) => {
  try {
    if (typeof req.query.ids !== "string") {
      return res.status(400).json({
        success: false,
        message: "Provide between two and four product IDs.",
      });
    }

    const productIds = [...new Set(req.query.ids.split(",").map((id) => id.trim()))];

    if (
      productIds.length < 2 ||
      productIds.length > 4 ||
      productIds.some((id) => !mongoose.isValidObjectId(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide two to four unique, valid product IDs.",
      });
    }

    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    }).populate("seller", "name");

    if (products.length !== productIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected products are unavailable.",
      });
    }

    const productsById = new Map(
      products.map((product) => [String(product._id), product])
    );

    return res.status(200).json({
      success: true,
      products: productIds.map((id) => productsById.get(id)),
      limitations: {
        verifiedRatings:
          "Ratings are based on published reviews from delivered purchases.",
      },
    });
  } catch (error) {
    next(error);
  }
};

const explainActiveProductComparison = async (req, res, next) => {
  try {
    if (
      !req.body ||
      !Array.isArray(req.body.ids) ||
      req.body.ids.length < 2 ||
      req.body.ids.length > 4
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide between two and four product IDs.",
      });
    }

    const productIds = [...new Set(req.body.ids)];
    if (
      productIds.length !== req.body.ids.length ||
      productIds.some(
        (id) => typeof id !== "string" || !mongoose.isValidObjectId(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide two to four unique, valid product IDs.",
      });
    }

    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    }).populate("seller", "name");

    if (products.length !== productIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected products are unavailable.",
      });
    }

    const facts = products.map((product) => ({
      productId: String(product._id),
      name: product.name,
      category: product.category,
      price: product.price,
      specifications: product.specifications || "Not provided",
      warranty: product.warranty || "Not provided",
      stock: product.stock,
      returnPolicy: product.returnPolicy || "Not provided",
      seller: product.seller?.name || "Unavailable",
      averageRating: Number(product.averageRating) || 0,
      numReviews: Number(product.numReviews) || 0,
    }));
    const result = await generateGeminiJson(
      "Compare only the supplied products and facts. For each product, explain concise strengths and limitations. " +
        "Do not infer quality, fit, reliability, reviews, or specifications beyond the supplied rating count and average. Mention when information is unavailable. " +
        'Return JSON: {"explanations":[{"productId":"...","strengths":["..."],"weaknesses":["..."]}]}. ' +
        JSON.stringify(facts)
    );

    if (!Array.isArray(result.explanations)) {
      return res.status(502).json({
        success: false,
        message: "The AI provider returned an unusable comparison explanation.",
      });
    }

    const allowedIds = new Set(productIds);
    const explainedIds = new Set();
    const explanations = result.explanations
      .filter(
        (item) =>
          allowedIds.has(String(item?.productId)) &&
          !explainedIds.has(String(item.productId)) &&
          Array.isArray(item?.strengths) &&
          Array.isArray(item?.weaknesses)
      )
      .map((item) => {
        const productId = String(item.productId);
        explainedIds.add(productId);
        return {
          productId,
          strengths: item.strengths
            .filter((entry) => typeof entry === "string")
            .slice(0, 5)
            .map((entry) => entry.slice(0, 300)),
          weaknesses: item.weaknesses
            .filter((entry) => typeof entry === "string")
            .slice(0, 5)
            .map((entry) => entry.slice(0, 300)),
        };
      });

    if (explainedIds.size !== productIds.length) {
      return res.status(502).json({
        success: false,
        message: "The AI provider did not return an explanation for every product.",
      });
    }

    return res.status(200).json({
      success: true,
      explanations,
      disclaimer:
        "AI explanations may be wrong. Check the displayed source data; review averages do not establish product quality.",
    });
  } catch (error) {
    return next(error);
  }
};


module.exports = {
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
  getAllActiveProducts,
  getRelatedProducts,
  getRecentlyViewedProducts,
  getActiveProductById,
  getActiveProductCategories,
  compareActiveProducts,
  explainActiveProductComparison,
};
