const mongoose = require("mongoose");
const Order = require("../models/order");
const Product = require("../models/Product");
const Review = require("../models/Review");

const REVIEW_LIMIT = 50;
const MAX_MODERATION_EVENTS = 100;

class ReviewRequestError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sanitizeText(value) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function validateReviewBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "A review object is required." };
  }
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    return { error: "Rating must be a whole number from 1 to 5." };
  }
  if (typeof body.comment !== "string") {
    return { error: "Review comment is required." };
  }
  if (body.title !== undefined && typeof body.title !== "string") {
    return { error: "Review title must be text." };
  }

  const title = sanitizeText(body.title || "");
  const comment = sanitizeText(body.comment);
  if (!comment) return { error: "Review comment cannot be empty." };
  if (title.length > 120) {
    return { error: "Review title must be 120 characters or fewer." };
  }
  if (comment.length > 2000) {
    return { error: "Review comment must be 2000 characters or fewer." };
  }

  return { value: { rating: body.rating, title, comment } };
}

function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined || value === "") return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number > 0 && number <= maximum ? number : null;
}

function buildRatingStatsPipeline(ratingDelta, reviewCountDelta) {
  return [
    {
      $set: {
        ratingSum: {
          $add: [{ $ifNull: ["$ratingSum", 0] }, ratingDelta],
        },
        numReviews: {
          $max: [
            0,
            { $add: [{ $ifNull: ["$numReviews", 0] }, reviewCountDelta] },
          ],
        },
      },
    },
    {
      $set: {
        ratingSum: { $max: [0, "$ratingSum"] },
        averageRating: {
          $cond: [
            { $gt: ["$numReviews", 0] },
            { $round: [{ $divide: ["$ratingSum", "$numReviews"] }, 2] },
            0,
          ],
        },
      },
    },
  ];
}

async function updateProductRatingStats(
  productId,
  ratingDelta,
  reviewCountDelta,
  session
) {
  if (ratingDelta === 0 && reviewCountDelta === 0) return;

  const result = await Product.updateOne(
    { _id: productId },
    buildRatingStatsPipeline(ratingDelta, reviewCountDelta),
    { session }
  );
  if (result.matchedCount === 0) {
    throw new ReviewRequestError(404, "Product not found.");
  }
}

async function withReviewTransaction(work) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function handleReviewError(error, res, next) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "You have already reviewed this product.",
    });
  }
  if (error instanceof ReviewRequestError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  return next(error);
}

function getSummary(product) {
  if (!product) throw new ReviewRequestError(404, "Product not found.");
  return {
    averageRating: Number(product.averageRating) || 0,
    numReviews: Number(product.numReviews) || 0,
  };
}

const getProductReviews = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const page = parsePositiveInteger(req.query.page, 1, 1_000_000);
    const limit = parsePositiveInteger(req.query.limit, 10, REVIEW_LIMIT);
    if (!page || !limit) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers; limit cannot exceed 50.",
      });
    }

    const product = await Product.findOne({ _id: id, isActive: true }).select(
      "averageRating numReviews"
    );
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const [reviews, count, ownReview] = await Promise.all([
      Review.find({ product: id, status: "published" })
        .select("rating title comment customer createdAt updatedAt")
        .populate("customer", "name")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.countDocuments({ product: id, status: "published" }),
      req.userRole === "customer"
        ? Review.findOne({ product: id, customer: req.userId })
            .select("_id rating title comment status createdAt updatedAt")
            .lean()
        : null,
    ]);

    return res.status(200).json({
      success: true,
      summary: getSummary(product),
      reviews,
      ownReview,
      pagination: {
        page,
        limit,
        pages: Math.ceil(count / limit),
        total: count,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const createProductReview = async (req, res, next) => {
  const validation = validateReviewBody(req.body);
  if (validation.error) {
    return res.status(400).json({ success: false, message: validation.error });
  }

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  try {
    const review = await withReviewTransaction(async (session) => {
      const product = await Product.findOne({
        _id: id,
        isActive: true,
      })
        .select("_id")
        .session(session);
      if (!product) {
        throw new ReviewRequestError(404, "Product not found.");
      }

      const existingReview = await Review.findOne({
        product: id,
        customer: req.userId,
      })
        .select("_id")
        .session(session);
      if (existingReview) {
        throw new ReviewRequestError(
          409,
          "You have already reviewed this product."
        );
      }

      const eligibleOrder = await Order.findOne({
        user: req.userId,
        orderStatus: { $nin: ["pending_payment", "cancelled"] },
        paymentStatus: { $ne: "failed" },
        items: {
          $elemMatch: {
            productId: id,
            orderStatus: "delivered",
          },
        },
      })
        .select("_id")
        .session(session);
      if (!eligibleOrder) {
        throw new ReviewRequestError(
          403,
          "You can review this product after an order containing it is delivered."
        );
      }

      const [createdReview] = await Review.create(
        [
          {
            product: id,
            customer: req.userId,
            rating: validation.value.rating,
            title: validation.value.title,
            comment: validation.value.comment,
            status: "published",
          },
        ],
        { session }
      );
      await updateProductRatingStats(id, createdReview.rating, 1, session);
      const updatedProduct = await Product.findById(id)
        .select("averageRating numReviews")
        .session(session);
      return { review: createdReview, summary: getSummary(updatedProduct) };
    });

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      ...review,
    });
  } catch (error) {
    return handleReviewError(error, res, next);
  }
};

const updateOwnReview = async (req, res, next) => {
  const validation = validateReviewBody(req.body);
  if (validation.error) {
    return res.status(400).json({ success: false, message: validation.error });
  }

  if (!mongoose.isValidObjectId(req.params.reviewId)) {
    return res.status(404).json({ success: false, message: "Review not found." });
  }

  try {
    const result = await withReviewTransaction(async (session) => {
      const review = await Review.findById(req.params.reviewId).session(session);
      if (!review) throw new ReviewRequestError(404, "Review not found.");
      if (String(review.customer) !== String(req.userId)) {
        throw new ReviewRequestError(403, "You can only edit your own review.");
      }

      const oldRating = review.rating;
      const wasPublished = review.status === "published";
      review.rating = validation.value.rating;
      review.title = validation.value.title;
      review.comment = validation.value.comment;
      await review.save({ session });

      await updateProductRatingStats(
        review.product,
        wasPublished ? review.rating - oldRating : 0,
        0,
        session
      );
      const product = await Product.findById(review.product)
        .select("averageRating numReviews")
        .session(session);

      return { review, summary: getSummary(product) };
    });

    return res.status(200).json({
      success: true,
      message: "Review updated successfully.",
      ...result,
    });
  } catch (error) {
    return handleReviewError(error, res, next);
  }
};

const deleteOwnReview = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.reviewId)) {
    return res.status(404).json({ success: false, message: "Review not found." });
  }

  try {
    const summary = await withReviewTransaction(async (session) => {
      const review = await Review.findById(req.params.reviewId).session(session);
      if (!review) throw new ReviewRequestError(404, "Review not found.");
      if (String(review.customer) !== String(req.userId)) {
        throw new ReviewRequestError(403, "You can only delete your own review.");
      }

      const ratingDelta =
        review.status === "published" ? -review.rating : 0;
      const reviewCountDelta = review.status === "published" ? -1 : 0;
      await Review.deleteOne({ _id: review._id }, { session });
      await updateProductRatingStats(
        review.product,
        ratingDelta,
        reviewCountDelta,
        session
      );
      const product = await Product.findById(review.product)
        .select("averageRating numReviews")
        .session(session);
      return getSummary(product);
    });

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
      summary,
    });
  } catch (error) {
    return handleReviewError(error, res, next);
  }
};

const getAdminReviews = async (req, res, next) => {
  try {
    const page = parsePositiveInteger(req.query.page, 1, 1_000_000);
    const limit = parsePositiveInteger(req.query.limit, 20, REVIEW_LIMIT);
    const status = req.query.status || "all";
    if (!page || !limit || !["all", "published", "hidden"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review moderation filters.",
      });
    }

    const filter = status === "all" ? {} : { status };
    const [reviews, count] = await Promise.all([
      Review.find(filter)
        .select("+moderationHistory")
        .populate("product", "name")
        .populate("customer", "name")
        .populate({
          path: "moderationHistory.moderator",
          select: "name",
        })
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reviews,
      pagination: {
        page,
        limit,
        pages: Math.ceil(count / limit),
        total: count,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const moderateReview = async (req, res, next) => {
  const { reviewId } = req.params;
  const { status, reason = "" } = req.body || {};
  if (!mongoose.isValidObjectId(reviewId)) {
    return res.status(404).json({ success: false, message: "Review not found." });
  }
  if (!["published", "hidden"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Review status must be published or hidden.",
    });
  }
  if (typeof reason !== "string" || reason.length > 500) {
    return res.status(400).json({
      success: false,
      message: "Moderation reason must be 500 characters or fewer.",
    });
  }

  try {
    const result = await withReviewTransaction(async (session) => {
      const review = await Review.findById(reviewId)
        .select("+moderationHistory")
        .session(session);
      if (!review) throw new ReviewRequestError(404, "Review not found.");
      if (review.status === status) {
        throw new ReviewRequestError(
          409,
          `Review is already ${status}.`
        );
      }

      const previousStatus = review.status;
      const cleanReason = sanitizeText(reason);
      review.status = status;
      review.moderationHistory.push({
        moderator: req.userId,
        fromStatus: previousStatus,
        toStatus: status,
        reason: cleanReason,
        changedAt: new Date(),
      });
      if (review.moderationHistory.length > MAX_MODERATION_EVENTS) {
        review.moderationHistory.splice(
          0,
          review.moderationHistory.length - MAX_MODERATION_EVENTS
        );
      }
      await review.save({ session });

      const wasPublished = previousStatus === "published";
      const isPublished = status === "published";
      const ratingDelta =
        (isPublished ? review.rating : 0) -
        (wasPublished ? review.rating : 0);
      const reviewCountDelta = Number(isPublished) - Number(wasPublished);
      await updateProductRatingStats(
        review.product,
        ratingDelta,
        reviewCountDelta,
        session
      );
      const product = await Product.findById(review.product)
        .select("averageRating numReviews")
        .session(session);
      return { review, summary: getSummary(product) };
    });

    return res.status(200).json({
      success: true,
      message: `Review ${status}.`,
      ...result,
    });
  } catch (error) {
    return handleReviewError(error, res, next);
  }
};

module.exports = {
  createProductReview,
  getProductReviews,
  updateOwnReview,
  deleteOwnReview,
  getAdminReviews,
  moderateReview,
  buildRatingStatsPipeline,
};
