const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/order");
const Review = require("../models/Review");
const {
  createProductReview,
  getProductReviews,
  updateOwnReview,
  deleteOwnReview,
  moderateReview,
} = require("../controllers/reviewsController");

const originalStartSession = mongoose.startSession;
const originalProductFindOne = Product.findOne;
const originalProductFindById = Product.findById;
const originalProductUpdateOne = Product.updateOne;
const originalOrderFindOne = Order.findOne;
const originalReviewCreate = Review.create;
const originalReviewFind = Review.find;
const originalReviewFindOne = Review.findOne;
const originalReviewFindById = Review.findById;
const originalReviewCountDocuments = Review.countDocuments;
const originalReviewDeleteOne = Review.deleteOne;

afterEach(() => {
  mongoose.startSession = originalStartSession;
  Product.findOne = originalProductFindOne;
  Product.findById = originalProductFindById;
  Product.updateOne = originalProductUpdateOne;
  Order.findOne = originalOrderFindOne;
  Review.create = originalReviewCreate;
  Review.find = originalReviewFind;
  Review.findOne = originalReviewFindOne;
  Review.findById = originalReviewFindById;
  Review.countDocuments = originalReviewCountDocuments;
  Review.deleteOne = originalReviewDeleteOne;
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function queryResult(value) {
  return {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean() {
      return Promise.resolve(value);
    },
    session() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function useMockTransaction() {
  const session = {
    async withTransaction(callback) {
      return callback();
    },
    async endSession() {},
  };
  mongoose.startSession = async () => session;
  return session;
}

function sampleReview(overrides = {}) {
  return {
    _id: "507f1f77bcf86cd799439020",
    product: "507f1f77bcf86cd799439011",
    customer: "507f1f77bcf86cd799439012",
    rating: 4,
    title: "Works well",
    comment: "A useful product.",
    status: "published",
    moderationHistory: [],
    async save() {},
    ...overrides,
  };
}

test("review schema enforces one review per customer and product with a unique index", () => {
  assert.ok(
    Review.schema.indexes().some(
      ([fields, options]) =>
        fields.product === 1 &&
        fields.customer === 1 &&
        options.unique === true
    )
  );
});

test("creating a delivered-purchase review publishes it and atomically updates product ratings", async () => {
  useMockTransaction();
  const sourceProduct = {
    _id: "507f1f77bcf86cd799439011",
    isActive: true,
    averageRating: 0,
    numReviews: 0,
  };
  let orderFilter;
  let created;
  let statsPipeline;
  let reviewSession;
  Product.findOne = () => queryResult(sourceProduct);
  Order.findOne = (filter) => {
    orderFilter = filter;
    return queryResult({ _id: "order-1" });
  };
  Review.findOne = () => queryResult(null);
  Review.create = async ([document], options) => {
    reviewSession = options.session;
    created = { ...document, _id: "review-1" };
    return [created];
  };
  Product.updateOne = async (_filter, pipeline, options) => {
    assert.equal(options.session, reviewSession);
    statsPipeline = pipeline;
    return { matchedCount: 1 };
  };
  Product.findById = () =>
    queryResult({ averageRating: 5, numReviews: 1 });

  const response = createResponse();
  await createProductReview(
    {
      params: { id: sourceProduct._id },
      userId: "507f1f77bcf86cd799439012",
      body: {
        rating: 5,
        title: "  <b>Excellent</b>  ",
        comment: "  <p>Great <b>quality.</b></p>  ",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(created.customer, "507f1f77bcf86cd799439012");
  assert.equal(created.status, "published");
  assert.equal(created.title, "Excellent");
  assert.equal(created.comment, "Great quality.");
  assert.equal(orderFilter.user, "507f1f77bcf86cd799439012");
  assert.deepEqual(orderFilter.items, {
    $elemMatch: {
      productId: sourceProduct._id,
      orderStatus: "delivered",
    },
  });
  assert.deepEqual(statsPipeline[0].$set.ratingSum, {
    $add: [{ $ifNull: ["$ratingSum", 0] }, 5],
  });
  assert.deepEqual(statsPipeline[0].$set.numReviews, {
    $max: [0, { $add: [{ $ifNull: ["$numReviews", 0] }, 1] }],
  });
  assert.deepEqual(statsPipeline[1].$set.averageRating, {
    $cond: [
      { $gt: ["$numReviews", 0] },
      { $round: [{ $divide: ["$ratingSum", "$numReviews"] }, 2] },
      0,
    ],
  });
  assert.equal(response.body.summary.numReviews, 1);
});

test("invalid ratings and products without a delivered order are rejected", async () => {
  let sessionStarted = false;
  mongoose.startSession = async () => {
    sessionStarted = true;
    return useMockTransaction();
  };
  const invalidResponse = createResponse();
  await createProductReview(
    {
      params: { id: "507f1f77bcf86cd799439011" },
      userId: "507f1f77bcf86cd799439012",
      body: { rating: 5.5, comment: "Not valid" },
    },
    invalidResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(invalidResponse.statusCode, 400);
  assert.equal(sessionStarted, false);

  useMockTransaction();
  Product.findOne = () =>
    queryResult({ _id: "507f1f77bcf86cd799439011", isActive: true });
  Order.findOne = () => queryResult(null);
  Review.findOne = () => queryResult(null);
  const unverifiedResponse = createResponse();
  await createProductReview(
    {
      params: { id: "507f1f77bcf86cd799439011" },
      userId: "507f1f77bcf86cd799439012",
      body: { rating: 5, comment: "Not purchased" },
    },
    unverifiedResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(unverifiedResponse.statusCode, 403);
});

test("duplicate review creation returns conflict instead of writing another review", async () => {
  useMockTransaction();
  Product.findOne = () =>
    queryResult({ _id: "507f1f77bcf86cd799439011", isActive: true });
  Review.findOne = () => queryResult(sampleReview());
  let created = false;
  Review.create = async () => {
    created = true;
  };

  const response = createResponse();
  await createProductReview(
    {
      params: { id: "507f1f77bcf86cd799439011" },
      userId: "507f1f77bcf86cd799439012",
      body: { rating: 4, comment: "Another review" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.equal(created, false);

  Review.findOne = () => queryResult(null);
  Order.findOne = () => queryResult({ _id: "order-1" });
  Review.create = async () => {
    throw Object.assign(new Error("Duplicate review index"), { code: 11000 });
  };
  Product.updateOne = async () => {
    throw new Error("rating aggregate must not change after duplicate insert");
  };
  const raceResponse = createResponse();
  await createProductReview(
    {
      params: { id: "507f1f77bcf86cd799439011" },
      userId: "507f1f77bcf86cd799439012",
      body: { rating: 4, comment: "Concurrent duplicate" },
    },
    raceResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(raceResponse.statusCode, 409);
});

test("products with no published reviews return zero rating statistics", async () => {
  Product.findOne = () =>
    queryResult({
      _id: "507f1f77bcf86cd799439011",
      averageRating: 0,
      numReviews: 0,
    });
  Review.find = () => queryResult([]);
  Review.countDocuments = async () => 0;

  const response = createResponse();
  await getProductReviews(
    { params: { id: "507f1f77bcf86cd799439011" }, query: {} },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.summary, { averageRating: 0, numReviews: 0 });
  assert.deepEqual(response.body.reviews, []);
});

test("customers cannot edit or delete another customer's review", async () => {
  useMockTransaction();
  Review.findById = () => queryResult(sampleReview());
  let saved = false;
  let deleted = false;
  Product.updateOne = async () => {
    throw new Error("rating aggregate must not change");
  };
  Review.deleteOne = async () => {
    deleted = true;
  };

  const updateResponse = createResponse();
  await updateOwnReview(
    {
      params: { reviewId: "507f1f77bcf86cd799439020" },
      userId: "507f1f77bcf86cd799439099",
      body: { rating: 2, comment: "Changed" },
    },
    updateResponse,
    (error) => {
      throw error;
    }
  );
  const deleteResponse = createResponse();
  await deleteOwnReview(
    {
      params: { reviewId: "507f1f77bcf86cd799439020" },
      userId: "507f1f77bcf86cd799439099",
    },
    deleteResponse,
    (error) => {
      throw error;
    }
  );

  assert.equal(updateResponse.statusCode, 403);
  assert.equal(deleteResponse.statusCode, 403);
  assert.equal(saved, false);
  assert.equal(deleted, false);
});

test("editing and deleting an owned published review apply only their rating deltas", async () => {
  useMockTransaction();
  const review = sampleReview({ customer: "customer-1", rating: 3 });
  Review.findById = () => queryResult(review);
  let summaryReads = 0;
  Product.findById = () => {
    summaryReads += 1;
    return queryResult(
      summaryReads === 1
        ? { averageRating: 5, numReviews: 1 }
        : { averageRating: 0, numReviews: 0 }
    );
  };
  let updatePipeline;
  let deletePipeline;
  Product.updateOne = async (_filter, pipeline) => {
    if (!updatePipeline) updatePipeline = pipeline;
    else deletePipeline = pipeline;
    return { matchedCount: 1 };
  };
  Review.deleteOne = async () => ({ deletedCount: 1 });

  const updateResponse = createResponse();
  await updateOwnReview(
    {
      params: { reviewId: "507f1f77bcf86cd799439020" },
      userId: "customer-1",
      body: { rating: 5, title: "Updated", comment: "Updated comment" },
    },
    updateResponse,
    (error) => {
      throw error;
    }
  );
  assert.deepEqual(updatePipeline[0].$set.ratingSum, {
    $add: [{ $ifNull: ["$ratingSum", 0] }, 2],
  });
  assert.deepEqual(updatePipeline[0].$set.numReviews, {
    $max: [0, { $add: [{ $ifNull: ["$numReviews", 0] }, 0] }],
  });

  const deleteResponse = createResponse();
  await deleteOwnReview(
    {
      params: { reviewId: "507f1f77bcf86cd799439020" },
      userId: "customer-1",
    },
    deleteResponse,
    (error) => {
      throw error;
    }
  );
  assert.deepEqual(deletePipeline[0].$set.ratingSum, {
    $add: [{ $ifNull: ["$ratingSum", 0] }, -5],
  });
  assert.deepEqual(deletePipeline[0].$set.numReviews, {
    $max: [0, { $add: [{ $ifNull: ["$numReviews", 0] }, -1] }],
  });
  assert.equal(deleteResponse.statusCode, 200);
});

test("moderation hides and republishes reviews with an audit trail and aggregate updates", async () => {
  useMockTransaction();
  const review = sampleReview({ customer: "customer-1", status: "hidden" });
  Review.findById = () => queryResult(review);
  let statsPipeline;
  Product.updateOne = async (_filter, pipeline) => {
    statsPipeline = pipeline;
    return { matchedCount: 1 };
  };
  Product.findById = () =>
    queryResult({ averageRating: 4, numReviews: 1 });

  const response = createResponse();
  await moderateReview(
    {
      params: { reviewId: "507f1f77bcf86cd799439020" },
      userId: "admin-1",
      body: { status: "published", reason: "Content reviewed" },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(review.status, "published");
  assert.equal(review.moderationHistory[0].moderator, "admin-1");
  assert.equal(review.moderationHistory[0].fromStatus, "hidden");
  assert.equal(review.moderationHistory[0].toStatus, "published");
  assert.deepEqual(statsPipeline[0].$set.ratingSum, {
    $add: [{ $ifNull: ["$ratingSum", 0] }, 4],
  });
  assert.deepEqual(statsPipeline[0].$set.numReviews, {
    $max: [0, { $add: [{ $ifNull: ["$numReviews", 0] }, 1] }],
  });
});
