const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const authRoutes = require("../routes/authRoutes");
const productRoutes = require("../routes/productRoutes");
const orderRoutes = require("../routes/orderRoutes");
const adminRoutes = require("../routes/adminRoutes");
const reviewRoutes = require("../routes/reviewRoutes");
const sellerCopilotRoutes = require("../routes/sellerCopilotRoutes");
const { csrfProtection } = require("../middleware/csrfMiddleware");

const originalFindById = User.findById;
const originalJwtSecret = process.env.JWT_SECRET;
const originalNodeEnv = process.env.NODE_ENV;
const originalFrontendOrigins = process.env.FRONTEND_ORIGINS;
const originalSameSite = process.env.COOKIE_SAME_SITE;

afterEach(() => {
  User.findById = originalFindById;
  for (const [key, value] of [
    ["JWT_SECRET", originalJwtSecret],
    ["NODE_ENV", originalNodeEnv],
    ["FRONTEND_ORIGINS", originalFrontendOrigins],
    ["COOKIE_SAME_SITE", originalSameSite],
  ]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function createToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "5m" });
}

test("direct API role boundaries, logout cookie clearing, and unauthenticated rejection", async () => {
  process.env.JWT_SECRET = "local-security-test-signing-key";
  process.env.NODE_ENV = "development";
  process.env.FRONTEND_ORIGINS = "http://localhost:5173";
  process.env.COOKIE_SAME_SITE = "lax";

  const users = new Map([
    ["507f1f77bcf86cd799439011", { role: "customer", status: "none" }],
    ["507f1f77bcf86cd799439012", { role: "seller", status: "approved" }],
    ["507f1f77bcf86cd799439013", { role: "admin", status: "none" }],
    ["507f1f77bcf86cd799439014", { role: "customer", status: "pending" }],
    ["507f1f77bcf86cd799439015", { role: "customer", status: "rejected" }],
  ]);
  User.findById = async (id) => {
    const user = users.get(String(id));
    return user
      ? {
          _id: id,
          role: user.role,
          sellerApplication: { status: user.status },
          isActive: true,
        }
      : null;
  };

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(csrfProtection);
  app.use("/api/auth", authRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/reviews", reviewRoutes);
  app.use("/api/seller/copilot", sellerCopilotRoutes);

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const customerToken = createToken("507f1f77bcf86cd799439011");
    const sellerToken = createToken("507f1f77bcf86cd799439012");
    const adminToken = createToken("507f1f77bcf86cd799439013");
    const pendingToken = createToken("507f1f77bcf86cd799439014");
    const rejectedToken = createToken("507f1f77bcf86cd799439015");
    const getWithToken = (path, token) =>
      fetch(`${baseUrl}${path}`, {
        headers: token ? { Cookie: `token=${token}` } : {},
      });

    assert.equal((await getWithToken("/auth/me")).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/auth/firebase/google`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:5173",
          },
          body: JSON.stringify({}),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/auth/firebase/google/link`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:5173",
          },
          body: JSON.stringify({ idToken: "untrusted-token" }),
        })
      ).status,
      401
    );
    assert.equal(
      (
        await fetch(
          `${baseUrl}/products/507f1f77bcf86cd799439011/reviews`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rating: 5, comment: "Guest attempt" }),
          }
        )
      ).status,
      401
    );
    assert.equal((await getWithToken("/admin/users", sellerToken)).status, 403);
    assert.equal((await getWithToken("/seller/copilot")).status, 401);
    assert.equal((await getWithToken("/admin/payments", customerToken)).status, 403);
    assert.equal((await getWithToken("/admin/payments", sellerToken)).status, 403);
    assert.equal((await getWithToken("/admin/payments")).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/orders/${"507f1f77bcf86cd799439020"}/upi/payments`, {
          headers: { Cookie: `token=${sellerToken}` },
        })
      ).status,
      403
    );
    assert.equal(
      (await getWithToken("/admin/seller-applications", customerToken)).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/auth/seller-application`, {
          method: "POST",
          headers: {
            Cookie: `token=${sellerToken}`,
            Origin: "http://localhost:5173",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ businessName: "Unapproved seller" }),
        })
      ).status,
      403
    );
    assert.equal((await getWithToken("/admin/reviews", customerToken)).status, 403);
    assert.equal((await getWithToken("/admin/reviews", sellerToken)).status, 403);
    assert.equal(
      (
        await fetch(`${baseUrl}/reviews/507f1f77bcf86cd799439020`, {
          method: "PUT",
          headers: {
            Cookie: `token=${sellerToken}`,
            Origin: "http://localhost:5173",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ rating: 5, comment: "Not allowed" }),
        })
      ).status,
      403
    );
    assert.equal(
      (await getWithToken("/products/my-products", customerToken)).status,
      403
    );
    for (const token of [pendingToken, rejectedToken, customerToken, adminToken]) {
      assert.equal((await getWithToken("/products/my-products", token)).status, 403);
      assert.equal((await getWithToken("/seller/copilot", token)).status, 403);
      assert.equal((await getWithToken("/orders/seller/orders", token)).status, 403);
      assert.equal(
        (
          await fetch(`${baseUrl}/products`, {
            method: "POST",
            headers: {
              Cookie: `token=${token}`,
              Origin: "http://localhost:5173",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
          })
        ).status,
        403
      );
    }
    const approvedSellerProductAttempt = await fetch(`${baseUrl}/products`, {
      method: "POST",
      headers: {
        Cookie: `token=${sellerToken}`,
        Origin: "http://localhost:5173",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    assert.equal(approvedSellerProductAttempt.status, 400);
    assert.equal((await getWithToken("/orders", sellerToken)).status, 403);
    assert.equal(
      (await getWithToken("/orders/seller/orders", customerToken)).status,
      403
    );
    assert.equal((await getWithToken("/orders", adminToken)).status, 403);

    const roleEscalationResponse = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        name: "Privilege Claim",
        email: "privilege-claim@shopkart.test",
        password: "local-only-test-password",
        role: "admin",
      }),
    });
    assert.equal(roleEscalationResponse.status, 403);

    const logoutResponse = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: `token=${sellerToken}`,
        Origin: "http://localhost:5173",
      },
    });
    assert.equal(logoutResponse.status, 200);
    assert.match(logoutResponse.headers.get("set-cookie") || "", /token=;/);
    assert.match(logoutResponse.headers.get("set-cookie") || "", /HttpOnly/i);
    assert.equal((await getWithToken("/products/my-products")).status, 401);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
