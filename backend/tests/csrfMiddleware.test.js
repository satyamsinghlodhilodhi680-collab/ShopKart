const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { csrfProtection } = require("../middleware/csrfMiddleware");

const originalOrigins = process.env.FRONTEND_ORIGINS;

afterEach(() => {
  if (originalOrigins === undefined) {
    delete process.env.FRONTEND_ORIGINS;
  } else {
    process.env.FRONTEND_ORIGINS = originalOrigins;
  }
});

function runMiddleware({ method = "POST", path = "/api/orders", origin, token }) {
  const response = {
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
  let nextCalled = false;
  csrfProtection(
    {
      method,
      path,
      cookies: token ? { token } : {},
      get(name) {
        return name === "origin" ? origin : undefined;
      },
    },
    response,
    () => {
      nextCalled = true;
    }
  );
  return { response, nextCalled };
}

test("CSRF middleware allows configured frontend origins and safe requests", () => {
  process.env.FRONTEND_ORIGINS =
    "http://localhost:5173,https://shop.example.test";

  const allowed = runMiddleware({
    origin: "https://shop.example.test",
    token: "session",
  });
  assert.equal(allowed.nextCalled, true);

  const safe = runMiddleware({
    method: "GET",
    origin: "https://attacker.example",
    token: "session",
  });
  assert.equal(safe.nextCalled, true);
});

test("CSRF middleware blocks untrusted and missing origins for cookie-authenticated mutations", () => {
  process.env.FRONTEND_ORIGINS = "http://localhost:5173";

  const untrusted = runMiddleware({
    origin: "https://attacker.example",
    token: "session",
  });
  assert.equal(untrusted.nextCalled, false);
  assert.equal(untrusted.response.statusCode, 403);

  const missing = runMiddleware({ token: "session" });
  assert.equal(missing.nextCalled, false);
  assert.equal(missing.response.statusCode, 403);
});

test("CSRF middleware permits credential-free server requests without Origin", () => {
  const result = runMiddleware({});
  assert.equal(result.nextCalled, true);
});
