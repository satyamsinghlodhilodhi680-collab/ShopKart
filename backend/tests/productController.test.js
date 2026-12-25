const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Product = require("../models/Product");
const Order = require("../models/order");
const {
  getAllActiveProducts,
  getRelatedProducts,
  getRecentlyViewedProducts,
  compareActiveProducts,
  explainActiveProductComparison,
} = require("../controllers/productController");

const originalFind = Product.find;
const originalFindOne = Product.findOne;
const originalCountDocuments = Product.countDocuments;
const originalOrderAggregate = Order.aggregate;
const originalFetch = global.fetch;
const originalGeminiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  Product.find = originalFind;
  Product.findOne = originalFindOne;
  Product.countDocuments = originalCountDocuments;
  Order.aggregate = originalOrderAggregate;
  global.fetch = originalFetch;
  if (originalGeminiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  }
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

test("catalog endpoint applies validated filters, sorting, and pagination", async () => {
  let actualFilter;
  let actualSort;
  let actualSkip;
  let actualLimit;
  const expectedProducts = [{ _id: "product-1", name: "Wireless Headphones" }];

  Product.find = (filter) => {
    actualFilter = filter;

    return {
      populate() {
        return this;
      },
      sort(sort) {
        actualSort = sort;
        return this;
      },
      skip(skip) {
        actualSkip = skip;
        return this;
      },
      limit(limit) {
        actualLimit = limit;
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(expectedProducts).then(resolve, reject);
      },
    };
  };
  Product.countDocuments = async () => 33;

  const response = createResponse();
  await getAllActiveProducts(
    {
      query: {
        search: "wireless.*",
        category: "Electronics",
        minPrice: "100",
        maxPrice: "1000",
        minRating: "4",
        maxRating: "5",
        inStock: "true",
        sort: "price-asc",
        page: "2",
        limit: "10",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(actualFilter.isActive, true);
  assert.equal(actualFilter.category, "Electronics");
  assert.deepEqual(actualFilter.price, { $gte: 100, $lte: 1000 });
  assert.deepEqual(actualFilter.averageRating, { $gte: 4, $lte: 5 });
  assert.deepEqual(actualFilter.stock, { $gt: 0 });
  assert.equal(actualFilter.$or[0].name.source, "wireless\\.\\*");
  assert.equal(actualFilter.$or[1].brand.source, "wireless\\.\\*");
  assert.equal(actualFilter.$or[2].description.source, "wireless\\.\\*");
  assert.equal(actualFilter.$or[3].specifications.source, "wireless\\.\\*");
  assert.equal(actualFilter.$or[4].category.source, "wireless\\.\\*");
  assert.deepEqual(actualSort, { price: 1, createdAt: -1 });
  assert.equal(actualSkip, 10);
  assert.equal(actualLimit, 10);
  assert.deepEqual(response.body.products, expectedProducts);
  assert.equal(response.body.count, 33);
  assert.deepEqual(response.body.pagination, {
    page: 2,
    limit: 10,
    pages: 4,
  });

  test("catalog popularity sort aggregates valid sales and preserves filters and pagination", async () => {
    const expectedProducts = [{ _id: "product-1", name: "Popular laptop" }];
    let pipeline;
    Order.aggregate = async (value) => {
      pipeline = value;
      return [{ products: expectedProducts, metadata: [{ total: 1 }] }];
    };
    const response = createResponse();

    await getAllActiveProducts(
      {
        query: {
          search: "laptop",
          category: "Electronics",
          inStock: "true",
          sort: "popular",
          page: "2",
          limit: "5",
        },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.products, expectedProducts);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.popularityAvailable, true);
    assert.deepEqual(response.body.pagination, { page: 2, limit: 5, pages: 1 });
    assert.ok(pipeline.some((stage) => stage.$match?.orderStatus));
    assert.ok(pipeline[0].$match.$or.some((condition) => condition.paymentStatus === "paid"));
    assert.ok(pipeline[0].$match.orderStatus.$nin.includes("awaiting_payment"));
    const lookup = pipeline.find((stage) => stage.$lookup)?.$lookup;
    assert.equal(lookup.from, Product.collection.name);
    assert.ok(lookup.pipeline.some((stage) => stage.$match?.category === "Electronics"));
    assert.ok(lookup.pipeline.some((stage) => stage.$match?.stock));
  });

  test("catalog rating sort uses persisted verified rating aggregates", async () => {
    let actualSort;
    Product.find = () => ({
      populate() {
        return this;
      },
      sort(sort) {
        actualSort = sort;
        return this;
      },
      skip() {
        return this;
      },
      limit() {
        return Promise.resolve([]);
      },
    });
    Product.countDocuments = async () => 0;
    const response = createResponse();

    await getAllActiveProducts(
      { query: { sort: "rating" } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.deepEqual(actualSort, {
      averageRating: -1,
      numReviews: -1,
      createdAt: -1,
    });
  });

  test("recently viewed lookup validates IDs and returns active products in viewed order", async () => {
    const firstId = "507f1f77bcf86cd799439011";
    const secondId = "507f1f77bcf86cd799439012";
    let actualFilter;
    let selection;
    Product.find = (filter) => {
      actualFilter = filter;
      return {
        select(fields) {
          selection = fields;
          return Promise.resolve([{ _id: secondId }, { _id: firstId }]);
        },
      };
    };
    const response = createResponse();

    await getRecentlyViewedProducts(
      { query: { ids: `${firstId},${secondId}` } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.deepEqual(actualFilter, {
      _id: { $in: [firstId, secondId] },
      isActive: true,
    });
    assert.match(selection, /averageRating/);
    assert.deepEqual(
      response.body.products.map((product) => product._id),
      [firstId, secondId]
    );
  });

  test("recently viewed lookup rejects malformed and oversized ID lists", async () => {
    const response = createResponse();
    let queryCount = 0;
    Product.find = () => {
      queryCount += 1;
      return Promise.resolve([]);
    };

    await getRecentlyViewedProducts(
      { query: { ids: "not-a-product-id" } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);

    const validId = "507f1f77bcf86cd799439011";
    await getRecentlyViewedProducts(
      { query: { ids: Array(9).fill(validId).join(",") } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  });

  test("catalog validates rating filters and rejects an invalid range", async () => {
    const response = createResponse();
    await getAllActiveProducts(
      { query: { minRating: "4", maxRating: "2" } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 400);
    assert.equal(
      response.body.message,
      "Minimum rating cannot exceed maximum rating."
    );
  });

  test("popular catalog falls back to the filtered newest products when there are no sales", async () => {
    const expectedProducts = [{ _id: "product-1", stock: 5 }];
    let actualFilter;
    Order.aggregate = async () => [{ products: [], metadata: [] }];
    Product.find = (filter) => {
      actualFilter = filter;
      return {
        sort() {
          return this;
        },
        skip() {
          return this;
        },
        limit: async () => expectedProducts,
      };
    };
    Product.countDocuments = async () => 1;
    const response = createResponse();

    await getAllActiveProducts(
      { query: { sort: "popular", page: "1", limit: "4", inStock: "true" } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.deepEqual(actualFilter, { isActive: true, stock: { $gt: 0 } });
    assert.equal(response.body.popularityAvailable, false);
    assert.equal(response.body.products, expectedProducts);
    assert.match(response.body.recommendationNote, /newest matching products/);
  });

  test("related products exclude the source and inactive or out-of-stock products", async () => {
    const sourceId = "507f1f77bcf86cd799439011";
    let sourceQuery;
    let relatedFilter;
    let relatedSelection;
    Product.findOne = (filter) => {
      sourceQuery = filter;
      return {
        select: async () => ({
          _id: sourceId,
          name: "Gaming laptop",
          brand: "Acme",
          category: "Electronics",
          specifications: "16GB gaming graphics",
          description: "Portable computer",
        }),
      };
    };
    Product.find = (filter) => {
      relatedFilter = filter;
      return {
        select(selection) {
          relatedSelection = selection;
          return this;
        },
        sort() {
          return this;
        },
        limit: async () => [
          {
            _id: "507f1f77bcf86cd799439012",
            name: "Gaming notebook",
            category: "Electronics",
            specifications: "16GB graphics",
            description: "Portable computer",
            price: 50000,
            stock: 2,
            isActive: true,
          },
        ],
      };
    };
    const response = createResponse();

    await getRelatedProducts(
      { params: { id: sourceId } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.deepEqual(sourceQuery, { _id: sourceId, isActive: true });
    assert.deepEqual(relatedFilter._id, { $ne: sourceId });
    assert.equal(relatedFilter.isActive, true);
    assert.deepEqual(relatedFilter.stock, { $gt: 0 });
    assert.equal(relatedFilter.$or[0].category, "Electronics");
    assert.ok(
      relatedFilter.$or.some((clause) =>
        clause.$or?.some((field) => field.brand)
      )
    );
    assert.match(relatedSelection, /createdAt/);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.products.length, 1);
    assert.notEqual(String(response.body.products[0]._id), sourceId);
  });
});

test("catalog endpoint rejects invalid price ranges", async () => {
  const response = createResponse();

  await getAllActiveProducts(
    { query: { minPrice: "1000", maxPrice: "100" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
  assert.equal(response.body.message, "Minimum price cannot exceed maximum price.");
});

test("catalog endpoint defaults to bounded pagination when no page is requested", async () => {
  const expectedProducts = [{ _id: "product-1", name: "Wireless Headphones" }];
  let actualSkip;
  let actualLimit;
  let actualCountFilter;

  Product.find = () => ({
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    skip(skip) {
      actualSkip = skip;
      return this;
    },
    limit(limit) {
      actualLimit = limit;
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(expectedProducts).then(resolve, reject);
    },
  });
  Product.countDocuments = async (filter) => {
    actualCountFilter = filter;
    return 40;
  };

  const response = createResponse();
  await getAllActiveProducts(
    { query: {} },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.count, 40);
  assert.deepEqual(response.body.products, expectedProducts);
  assert.deepEqual(response.body.pagination, { page: 1, limit: 24, pages: 2 });
  assert.equal(actualSkip, 0);
  assert.equal(actualLimit, 24);
  assert.deepEqual(actualCountFilter, { isActive: true });
});

test("seller product route is matched before the dynamic product ID route", () => {
  const router = require("../routes/productRoutes");
  const getPaths = router.stack
    .filter((layer) => layer.route?.methods.get)
    .map((layer) => layer.route.path);

  assert.ok(getPaths.indexOf("/my-products") < getPaths.indexOf("/:id"));
  assert.ok(getPaths.indexOf("/related/:id") < getPaths.indexOf("/:id"));
});

test("comparison endpoint validates two to four unique product IDs", async () => {
  let queried = false;
  const response = createResponse();

  await compareActiveProducts(
    { query: { ids: "invalid,invalid" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(queried, false);

  const firstId = "507f1f77bcf86cd799439011";
  const secondId = "507f1f77bcf86cd799439012";
  const selectedProducts = [
    { _id: firstId, price: 99, seller: { name: "Seller A" } },
    { _id: secondId, price: 120, seller: { name: "Seller B" } },
  ];
  Product.find = (filter) => {
    queried = true;
    assert.deepEqual(filter, {
      _id: { $in: [firstId, secondId] },
      isActive: true,
    });
    return {
      populate: async (path, fields) => {
        assert.equal(path, "seller");
        assert.equal(fields, "name");
        return selectedProducts;
      },
    };
  };

  const successResponse = createResponse();
  await compareActiveProducts(
    { query: { ids: `${firstId},${secondId}` } },
    successResponse,
    (error) => {
      throw error;
    }
  );

  assert.equal(queried, true);
  assert.deepEqual(successResponse.body.products, selectedProducts);
  assert.match(successResponse.body.limitations.verifiedRatings, /delivered purchases/);
});

test("AI comparison explanations use actual product IDs and require Gemini configuration", async () => {
  const firstId = "507f1f77bcf86cd799439011";
  const secondId = "507f1f77bcf86cd799439012";
  const products = [
    { _id: firstId, name: "Product A", price: 99, seller: { name: "Seller A" } },
    { _id: secondId, name: "Product B", price: 120, seller: { name: "Seller B" } },
  ];
  Product.find = () => ({
    populate: async () => products,
  });
  process.env.GEMINI_API_KEY = "test-key";
  global.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.match(body.contents[0].parts[0].text, /Product A/);
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    explanations: products.map((product) => ({
                      productId: product._id,
                      strengths: ["Data-backed fact"],
                      weaknesses: ["Information unavailable"],
                    })),
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };
  const response = createResponse();

  await explainActiveProductComparison(
    { body: { ids: [firstId, secondId] } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.explanations.length, 2);

  delete process.env.GEMINI_API_KEY;
  const blockedResponse = createResponse();
  let forwardedError;
  await explainActiveProductComparison(
    { body: { ids: [firstId, secondId] } },
    blockedResponse,
    (error) => {
      forwardedError = error;
    }
  );
  assert.equal(forwardedError.statusCode, 503);
});
