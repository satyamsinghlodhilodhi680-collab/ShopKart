const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const originalFindById = User.findById;
const originalJwtSecret = process.env.JWT_SECRET;
const validId = "507f1f77bcf86cd799439011";

afterEach(() => {
  User.findById = originalFindById;
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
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

function signedToken(payload = { userId: validId }) {
  process.env.JWT_SECRET = "test-secret";
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1m" });
}

test("auth middleware loads current role and identity from the database, not token role", async () => {
  const user = { _id: validId, role: "customer", isActive: true };
  let lookupId;
  User.findById = async (id) => {
    lookupId = id;
    return user;
  };
  const request = {
    cookies: { token: signedToken({ userId: validId, role: "admin" }) },
  };
  let nextCalled = false;

  await authMiddleware(request, createResponse(), (error) => {
    if (error) throw error;
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(lookupId, validId);
  assert.equal(request.userId, validId);
  assert.equal(request.userRole, "customer");
  assert.equal(request.authUser, user);
});

test("auth middleware distinguishes missing, invalid, deleted, and disabled sessions", async () => {
  const missingResponse = createResponse();
  await authMiddleware({ cookies: {} }, missingResponse, () => {
    throw new Error("next must not be called");
  });
  assert.equal(missingResponse.statusCode, 401);

  const invalidResponse = createResponse();
  await authMiddleware({ cookies: { token: "invalid" } }, invalidResponse, () => {
    throw new Error("next must not be called");
  });
  assert.equal(invalidResponse.statusCode, 401);

  User.findById = async () => null;
  const deletedResponse = createResponse();
  await authMiddleware(
    { cookies: { token: signedToken() } },
    deletedResponse,
    () => {
      throw new Error("next must not be called");
    }
  );
  assert.equal(deletedResponse.statusCode, 401);

  User.findById = async () => ({
    _id: validId,
    role: "seller",
    isActive: false,
  });
  const disabledResponse = createResponse();
  await authMiddleware(
    { cookies: { token: signedToken() } },
    disabledResponse,
    () => {
      throw new Error("next must not be called");
    }
  );
  assert.equal(disabledResponse.statusCode, 403);
});

test("auth database errors are forwarded instead of reported as invalid credentials", async () => {
  const databaseError = new Error("database unavailable");
  User.findById = async () => {
    throw databaseError;
  };
  let forwarded;

  await authMiddleware(
    { cookies: { token: signedToken() } },
    createResponse(),
    (error) => {
      forwarded = error;
    }
  );

  assert.equal(forwarded, databaseError);
});

test("role middleware uses the role resolved by auth middleware", () => {
  const response = createResponse();
  let nextCalled = false;
  authorizeRoles("admin")(
    { userRole: "seller" },
    response,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);

  authorizeRoles("customer")(
    { userRole: "customer" },
    createResponse(),
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, true);
});

test("seller role middleware requires an approved application", () => {
  for (const status of ["pending", "rejected", "none"]) {
    const response = createResponse();
    let nextCalled = false;

    authorizeRoles("seller")(
      {
        userRole: "seller",
        authUser: { sellerApplication: { status } },
      },
      response,
      () => {
        nextCalled = true;
      }
    );

    assert.equal(response.statusCode, 403, `${status} sellers must be denied`);
    assert.equal(nextCalled, false);
  }

  let approvedSellerAllowed = false;
  authorizeRoles("seller")(
    {
      userRole: "seller",
      authUser: { sellerApplication: { status: "approved" } },
    },
    createResponse(),
    () => {
      approvedSellerAllowed = true;
    }
  );
  assert.equal(approvedSellerAllowed, true);

  let adminAllowed = false;
  authorizeRoles("admin")(
    { userRole: "admin", authUser: { role: "admin" } },
    createResponse(),
    () => {
      adminAllowed = true;
    }
  );
  assert.equal(adminAllowed, true);
});
