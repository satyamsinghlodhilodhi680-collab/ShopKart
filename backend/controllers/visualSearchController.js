const Product = require("../models/Product");
const { generateGeminiJson } = require("../services/geminiService");

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "for",
  "in",
  "of",
  "on",
  "the",
  "with",
  "यह",
  "एक",
  "और",
  "के",
  "की",
  "का",
]);
const PRODUCT_TEXT_FIELDS = [
  "name",
  "description",
  "category",
  "specifications",
];

function getImageType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )
  ) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

function normalizeTerms(query, attributes) {
  const candidates = [query, ...attributes]
    .flatMap((value) => value.match(/[\p{L}\p{N}]+/gu) || [])
    .map((value) => value.toLocaleLowerCase())
    .filter((value) => value.length > 1 && !STOP_WORDS.has(value));

  return [...new Set(candidates)].slice(0, 12);
}

function imageError(message) {
  return { success: false, message };
}

const searchByImage = async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json(imageError("Invalid image search request."));
    }

    const { consent, image, category, minPrice, maxPrice } = req.body;

    if (consent !== true) {
      return res.status(400).json(
        imageError("Confirm that the image may be processed by the configured AI provider.")
      );
    }

    if (
      !image ||
      typeof image.data !== "string" ||
      !ALLOWED_IMAGE_TYPES.has(image.mimeType) ||
      image.data.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
        image.data
      )
    ) {
      return res.status(400).json(
        imageError("Upload a valid JPEG, PNG, or WebP image up to 4 MB.")
      );
    }

    const imageBuffer = Buffer.from(image.data, "base64");
    const detectedType = getImageType(imageBuffer);
    if (
      imageBuffer.length === 0 ||
      imageBuffer.length > MAX_IMAGE_BYTES ||
      detectedType !== image.mimeType
    ) {
      return res.status(400).json(
        imageError("The uploaded image is invalid or does not match its format.")
      );
    }

    if (
      category !== undefined &&
      (typeof category !== "string" || category.length > 100)
    ) {
      return res.status(400).json(imageError("Invalid category filter."));
    }

    const priceFilter = {};
    for (const [field, operator] of [
      ["minPrice", "$gte"],
      ["maxPrice", "$lte"],
    ]) {
      const value = req.body[field];
      if (value === undefined || value === "") continue;
      const price = Number(value);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json(imageError(`Invalid ${field} filter.`));
      }
      priceFilter[operator] = price;
    }

    if (
      priceFilter.$gte !== undefined &&
      priceFilter.$lte !== undefined &&
      priceFilter.$gte > priceFilter.$lte
    ) {
      return res.status(400).json(
        imageError("Minimum price cannot exceed maximum price.")
      );
    }

    const recognition = await generateGeminiJson(
      "Identify only visible product type, color, material, and distinctive design attributes. " +
        'Return JSON with "query" (short product search phrase) and "attributes" (array of visible terms). ' +
        "Do not guess a brand or invisible product specifications.",
      { mimeType: detectedType, data: image.data }
    );

    if (
      typeof recognition.query !== "string" ||
      !Array.isArray(recognition.attributes) ||
      recognition.attributes.some((attribute) => typeof attribute !== "string")
    ) {
      return res.status(502).json(
        imageError("The image recognition provider returned an unusable description.")
      );
    }

    const terms = normalizeTerms(
      recognition.query.slice(0, 300),
      recognition.attributes.slice(0, 8).map((attribute) => attribute.slice(0, 80))
    );
    if (terms.length === 0) {
      return res.status(200).json({
        success: true,
        recognizedDescription: recognition.query.slice(0, 300),
        products: [],
        message: "No usable visual attributes were recognized.",
      });
    }

    const filter = { isActive: true };
    if (category) filter.category = category;
    if (Object.keys(priceFilter).length) filter.price = priceFilter;
    filter.$or = terms.flatMap((term) =>
      PRODUCT_TEXT_FIELDS.map((field) => ({
        [field]: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
      }))
    );

    const products = await Product.find(filter)
      .populate("seller", "name")
      .limit(100);

    const rankedProducts = products
      .map((product) => {
        const productText = PRODUCT_TEXT_FIELDS.map((field) =>
          String(product[field] || "").toLocaleLowerCase()
        ).join(" ");
        const matchedTerms = terms.filter((term) => productText.includes(term));

        return {
          product,
          matchedTerms,
          score: matchedTerms.length / terms.length,
        };
      })
      .filter((match) => match.matchedTerms.length > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 24)
      .map(({ product, matchedTerms, score }) => ({
        ...product.toObject(),
        similarity: Math.round(score * 100),
        matchReasons: matchedTerms,
      }));

    return res.status(200).json({
      success: true,
      recognizedDescription: recognition.query.slice(0, 300),
      products: rankedProducts,
      matchingMethod:
        "Provider-recognized visual attributes matched against actual ShopKart catalog text; this is not image-embedding similarity.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { searchByImage };
