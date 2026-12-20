const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const Product = require("../models/Product");
const { searchByImage } = require("../controllers/visualSearchController");

const originalFind = Product.find;
const originalFetch = global.fetch;
const originalGeminiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  Product.find = originalFind;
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

test("visual search validates consent, image format, and image size before provider use", async () => {
  let providerCalled = false;
  global.fetch = async () => {
    providerCalled = true;
    throw new Error("should not be called");
  };
  const response = createResponse();

  await searchByImage(
    {
      body: {
        consent: false,
        image: { mimeType: "image/png", data: "invalid" },
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(providerCalled, false);
});

test("visual search returns actual catalog records ranked by recognized text overlap", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const imageBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const product = {
    _id: "507f1f77bcf86cd799439011",
    name: "Red Handbag",
    description: "Leather shoulder bag",
    category: "Accessories",
    price: 1200,
    toObject() {
      return { ...this };
    },
  };
  let actualFilter;
  Product.find = (filter) => {
    actualFilter = filter;
    return {
      populate() {
        return this;
      },
      limit: async (limit) => {
        assert.equal(limit, 100);
        return [product];
      },
    };
  };
  global.fetch = async (_url, options) => {
    assert.equal(options.headers["x-goog-api-key"], "test-key");
    const body = JSON.parse(options.body);
    assert.equal(body.contents[0].parts[1].inline_data.mime_type, "image/png");
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    query: "red handbag",
                    attributes: ["red", "handbag"],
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
  await searchByImage(
    {
      userId: "customer-1",
      body: {
        consent: true,
        image: {
          mimeType: "image/png",
          data: imageBytes.toString("base64"),
        },
        category: "Accessories",
        minPrice: "100",
        maxPrice: "2000",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(actualFilter.isActive, true);
  assert.equal(actualFilter.category, "Accessories");
  assert.deepEqual(actualFilter.price, { $gte: 100, $lte: 2000 });
  assert.equal(response.body.products[0]._id, product._id);
  assert.equal(response.body.products[0].similarity, 100);
  assert.deepEqual(response.body.products[0].matchReasons, ["red", "handbag"]);
  assert.match(response.body.matchingMethod, /actual ShopKart catalog text/);
});

test("visual search reports missing Gemini credentials as blocked", async () => {
  delete process.env.GEMINI_API_KEY;
  const imageBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const response = createResponse();
  let forwardedError;

  await searchByImage(
    {
      body: {
        consent: true,
        image: {
          mimeType: "image/png",
          data: imageBytes.toString("base64"),
        },
      },
    },
    response,
    (error) => {
      forwardedError = error;
    }
  );

  assert.equal(forwardedError.statusCode, 503);
  assert.match(forwardedError.message, /GEMINI_API_KEY/);
});
