const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const firebaseAuthService = require("../services/firebaseAuthService");
const {
  registerUser,
  loginUser,
  firebaseGoogleLogin,
  linkFirebaseGoogleAccount,
  getMe,
  logoutUser,
} = require("../controllers/authController");

const originalFindOne = User.findOne;
const originalCreate = User.create;
const originalVerifyFirebaseIdToken = firebaseAuthService.verifyFirebaseIdToken;
const originalJwtSecret = process.env.JWT_SECRET;
const originalAdminEmail = process.env.ADMIN_EMAIL;
const originalNodeEnv = process.env.NODE_ENV;
const originalSameSite = process.env.COOKIE_SAME_SITE;

afterEach(() => {
  User.findOne = originalFindOne;
  User.create = originalCreate;
  firebaseAuthService.verifyFirebaseIdToken = originalVerifyFirebaseIdToken;
  for (const [key, value] of [
    ["JWT_SECRET", originalJwtSecret],
    ["ADMIN_EMAIL", originalAdminEmail],
    ["NODE_ENV", originalNodeEnv],
    ["COOKIE_SAME_SITE", originalSameSite],
  ]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookieValue: null,
    cookieOptions: null,
    clearedCookie: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookieValue = { name, value };
      this.cookieOptions = options;
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookie = { name, options };
      return this;
    },
  };
}

function createFirebaseGoogleToken(overrides = {}) {
  return {
    uid: "firebase-user-id",
    email: "customer@example.test",
    email_verified: true,
    name: "Firebase User",
    firebase: {
      sign_in_provider: "google.com",
      identities: {
        "google.com": ["google-provider-user-id"],
      },
    },
    ...overrides,
  };
}

test("public registration rejects privilege claims and creates customer role only", async () => {
  let createCalled = false;
  User.findOne = async () => null;
  User.create = async (data) => {
    createCalled = true;
    assert.equal(data.role, "customer");
    return {
      _id: "customer-1",
      name: data.name,
      email: data.email,
      role: data.role,
    };
  };

  const escalationResponse = createResponse();
  await registerUser(
    {
      body: {
        name: "Mallory",
        email: "mallory@example.test",
        password: "password123",
        role: "admin",
      },
    },
    escalationResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(escalationResponse.statusCode, 403);
  assert.equal(createCalled, false);

  const sellerResponse = createResponse();
  await registerUser(
    {
      body: {
        name: "Seller",
        email: "seller@example.test",
        password: "password123",
        role: "seller",
      },
    },
    sellerResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(sellerResponse.statusCode, 403);
  assert.equal(createCalled, false);

  const customerResponse = createResponse();
  await registerUser(
    {
      body: {
        name: "Customer",
        email: "CUSTOMER@example.test",
        password: "password123",
      },
    },
    customerResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(customerResponse.statusCode, 201);
  assert.equal(customerResponse.body.user.role, "customer");
});

test("configured verified Firebase Google identity receives admin role, while other users are customers", async () => {
  process.env.JWT_SECRET = "test-google-jwt-secret";
  process.env.ADMIN_EMAIL = " ADMIN@EXAMPLE.TEST ";
  const createdUsers = [];
  firebaseAuthService.verifyFirebaseIdToken = async (idToken) =>
    createFirebaseGoogleToken({
      email: idToken === "admin-token" ? "Admin@example.test" : "customer@example.test",
      firebase: {
        sign_in_provider: "google.com",
        identities: { "google.com": [`google-${idToken}`] },
      },
    });
  User.findOne = async () => null;
  User.create = async (data) => {
    createdUsers.push(data);
    return { _id: `user-${createdUsers.length}`, ...data, isActive: true };
  };

  const adminResponse = createResponse();
  await firebaseGoogleLogin(
    { body: { idToken: "admin-token", role: "customer" } },
    adminResponse,
    (error) => { throw error; }
  );
  assert.equal(adminResponse.statusCode, 200);
  assert.equal(adminResponse.body.user.role, "admin");

  const customerResponse = createResponse();
  await firebaseGoogleLogin(
    { body: { idToken: "customer-token", role: "admin" } },
    customerResponse,
    (error) => { throw error; }
  );
  assert.equal(customerResponse.statusCode, 200);
  assert.equal(customerResponse.body.user.role, "customer");
  assert.deepEqual(createdUsers.map((user) => user.role), ["admin", "customer"]);
});

test("unverified Firebase email and non-Google Firebase providers are rejected", async () => {
  process.env.ADMIN_EMAIL = "admin@example.test";
  let lookupCalled = false;
  firebaseAuthService.verifyFirebaseIdToken = async (idToken) =>
    createFirebaseGoogleToken({
      email: "admin@example.test",
      email_verified: idToken !== "unverified-token",
      firebase: {
        sign_in_provider: idToken === "password-provider-token" ? "password" : "google.com",
        identities: { "google.com": ["verified-google-id"] },
      },
    });
  User.findOne = async () => {
    lookupCalled = true;
    return null;
  };

  const unverifiedResponse = createResponse();
  await firebaseGoogleLogin(
    { body: { idToken: "unverified-token" } },
    unverifiedResponse,
    (error) => { throw error; }
  );
  assert.equal(unverifiedResponse.statusCode, 401);

  const otherProviderResponse = createResponse();
  await firebaseGoogleLogin(
    { body: { idToken: "password-provider-token" } },
    otherProviderResponse,
    (error) => { throw error; }
  );
  assert.equal(otherProviderResponse.statusCode, 401);
  assert.equal(lookupCalled, false);
});

test("invalid and expired Firebase tokens are rejected before user lookup", async () => {
  let lookupCalled = false;
  User.findOne = async () => {
    lookupCalled = true;
    return null;
  };

  for (const code of ["auth/invalid-id-token", "auth/id-token-expired"]) {
    firebaseAuthService.verifyFirebaseIdToken = async () => {
      const error = new Error("Invalid Firebase token.");
      error.code = code;
      throw error;
    };
    const response = createResponse();
    await firebaseGoogleLogin(
      { body: { idToken: "untrusted-token" } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 401);
    assert.equal(response.cookieValue, null);
  }
  assert.equal(lookupCalled, false);
});

test("Firebase Admin credential failures are surfaced as service unavailable", async () => {
  firebaseAuthService.verifyFirebaseIdToken = async () => {
    const error = new Error("Firebase Admin credentials are unavailable.");
    error.code = "app/invalid-credential";
    throw error;
  };
  const response = createResponse();
  let forwardedError;

  await firebaseGoogleLogin(
    { body: { idToken: "firebase-id-token" } },
    response,
    (error) => { forwardedError = error; }
  );

  assert.equal(forwardedError.statusCode, 503);
  assert.equal(response.statusCode, 200);
  assert.equal(response.cookieValue, null);
});

test("configured-admin password registration remains rejected", async () => {
  process.env.ADMIN_EMAIL = "admin@example.test";
  let createCalled = false;
  User.findOne = async () => null;
  User.create = async () => {
    createCalled = true;
  };
  const registrationResponse = createResponse();
  await registerUser(
    {
      body: {
        name: "Admin",
        email: "ADMIN@example.test",
        password: "password123",
      },
    },
    registrationResponse,
    (error) => { throw error; }
  );
  assert.equal(registrationResponse.statusCode, 403);
  assert.equal(createCalled, false);
});

test("Firebase Google login refuses to auto-link a pre-existing password account", async () => {
  delete process.env.ADMIN_EMAIL;
  firebaseAuthService.verifyFirebaseIdToken = async () =>
    createFirebaseGoogleToken({ email: "existing@example.test" });
  let queryCount = 0;
  User.findOne = async (filter) => {
    queryCount += 1;
    if (filter.googleId) return null;
    return { _id: "existing-user", email: "existing@example.test", password: "hashed" };
  };

  const response = createResponse();
  await firebaseGoogleLogin(
    { body: { idToken: "existing-token" } },
    response,
    (error) => { throw error; }
  );
  assert.equal(response.statusCode, 409);
  assert.equal(queryCount, 2);
  assert.equal(response.cookieValue, null);
});

test("Firebase login matches existing Google accounts by their provider ID", async () => {
  process.env.JWT_SECRET = "test-firebase-jwt-secret";
  delete process.env.ADMIN_EMAIL;
  const linkedUser = {
    _id: "existing-google-account",
    name: "Existing Customer",
    email: "customer@example.test",
    role: "customer",
    googleId: "google-provider-user-id",
    isActive: true,
  };
  firebaseAuthService.verifyFirebaseIdToken = async () =>
    createFirebaseGoogleToken();
  User.findOne = async (filter) =>
    filter.googleId === "google-provider-user-id" ? linkedUser : null;
  const response = createResponse();

  await firebaseGoogleLogin(
    { body: { idToken: "existing-firebase-token" } },
    response,
    (error) => { throw error; }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.id, linkedUser._id);
  assert.equal(response.body.user.role, "customer");
  assert.equal(response.cookieOptions.httpOnly, true);
});

test("configured admin password account links only after matching verified Firebase identity", async () => {
  process.env.ADMIN_EMAIL = "admin@example.test";
  const user = {
    _id: "507f1f77bcf86cd799439011",
    email: "ADMIN@example.test",
    role: "customer",
    googleId: undefined,
    save: async () => {},
  };
  firebaseAuthService.verifyFirebaseIdToken = async () =>
    createFirebaseGoogleToken({
      email: "admin@example.test",
      firebase: {
        sign_in_provider: "google.com",
        identities: { "google.com": ["verified-admin-sub"] },
      },
    });
  User.findById = () => ({ select: async () => user });
  User.findOne = async () => null;
  const response = createResponse();

  await linkFirebaseGoogleAccount(
    { userId: user._id, body: { idToken: "verified-admin-token" } },
    response,
    (error) => { throw error; }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(user.googleId, "verified-admin-sub");
  assert.equal(user.role, "admin");
});

test("email/password login rejects Google-only accounts without attempting password comparison", async () => {
  User.findOne = () => ({
    select: async () => ({
      isActive: true,
      password: undefined,
      comparePassword: async () => {
        throw new Error("Password comparison should not be called.");
      },
    }),
  });
  const response = createResponse();

  await loginUser(
    { body: { email: "google@example.test", password: "password123" } },
    response,
    (error) => { throw error; }
  );

  assert.equal(response.statusCode, 401);
});

test("login issues an HTTP-only cookie and signs no trusted role claim", async () => {
  process.env.JWT_SECRET = "test-jwt-secret";
  process.env.NODE_ENV = "development";
  delete process.env.COOKIE_SAME_SITE;
  const user = {
    _id: "507f1f77bcf86cd799439011",
    name: "Seller",
    email: "seller@example.test",
    password: "hashed-password",
    role: "seller",
    isActive: true,
    comparePassword: async (password) => password === "correct-password",
  };
  User.findOne = () => ({
    select: async (fields) => {
      assert.equal(fields, "+password");
      return user;
    },
  });
  const response = createResponse();

  await loginUser(
    {
      body: {
        email: "seller@example.test",
        password: "correct-password",
        role: "admin",
      },
    },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.role, "seller");
  assert.equal(response.cookieOptions.httpOnly, true);
  assert.equal(response.cookieOptions.secure, false);
  assert.equal(response.cookieOptions.sameSite, "lax");
  const tokenPayload = jwt.verify(response.cookieValue.value, process.env.JWT_SECRET);
  assert.equal(tokenPayload.userId, user._id);
  assert.equal(tokenPayload.role, undefined);
});

test("production login cookie is cross-site compatible despite a lax override", async () => {
  process.env.JWT_SECRET = "test-production-jwt-secret";
  process.env.NODE_ENV = "production";
  process.env.COOKIE_SAME_SITE = "lax";
  const user = {
    _id: "507f1f77bcf86cd799439011",
    name: "Customer",
    email: "customer@example.test",
    password: "hashed-password",
    role: "customer",
    isActive: true,
    comparePassword: async () => true,
  };
  User.findOne = () => ({
    select: async () => user,
  });
  const response = createResponse();

  await loginUser(
    { body: { email: user.email, password: "correct-password" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.cookieValue.name, "token");
  assert.deepEqual(response.cookieOptions, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
});

test("disabled accounts cannot log in and malformed credentials are rejected", async () => {
  let queried = false;
  User.findOne = () => {
    queried = true;
    return { select: async () => null };
  };
  const invalidResponse = createResponse();
  await loginUser(
    { body: { email: 3, password: "password" } },
    invalidResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(invalidResponse.statusCode, 400);
  assert.equal(queried, false);

  User.findOne = () => ({
    select: async () => ({
      isActive: false,
      comparePassword: async () => true,
    }),
  });
  const disabledResponse = createResponse();
  await loginUser(
    { body: { email: "disabled@example.test", password: "password" } },
    disabledResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(disabledResponse.statusCode, 401);
});

test("get-me serializes the authenticated database user and logout clears matching cookie options", async () => {
  const authenticatedUser = {
    _id: "customer-1",
    name: "Customer",
    email: "customer@example.test",
    role: "customer",
  };
  const meResponse = createResponse();
  await getMe(
    { authUser: authenticatedUser },
    meResponse,
    (error) => {
      throw error;
    }
  );
  assert.equal(meResponse.body.user.role, "customer");
  assert.equal(meResponse.body.user.password, undefined);

  process.env.NODE_ENV = "production";
  process.env.COOKIE_SAME_SITE = "lax";
  const logoutResponse = createResponse();
  logoutUser({}, logoutResponse);
  assert.equal(logoutResponse.clearedCookie.name, "token");
  assert.deepEqual(logoutResponse.clearedCookie.options, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
  });
});
