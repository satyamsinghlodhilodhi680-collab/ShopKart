
const User = require("../models/user");
const jwt = require("jsonwebtoken");
const firebaseAuthService = require("../services/firebaseAuthService");

const invalidFirebaseTokenCodes = new Set([
  "auth/argument-error",
  "auth/id-token-expired",
  "auth/id-token-revoked",
  "auth/invalid-id-token",
  "auth/user-disabled",
]);
const firebaseNetworkErrorCodes = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
]);
const firebaseServiceErrorCodes = new Set([
  "app/invalid-credential",
  "auth/insufficient-permission",
]);

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function getConfiguredAdminEmail() {
  const configuredEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  if (
    configuredEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)
  ) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  return configuredEmail;
}

async function verifyFirebaseGoogleIdentity(idToken) {
  const decodedToken = await firebaseAuthService.verifyFirebaseIdToken(idToken);
  const googleIds = decodedToken?.firebase?.identities?.["google.com"];
  const googleId = Array.isArray(googleIds) ? googleIds[0] : "";

  if (
    !decodedToken ||
    typeof decodedToken.uid !== "string" ||
    decodedToken.firebase?.sign_in_provider !== "google.com" ||
    typeof googleId !== "string" ||
    !googleId.trim() ||
    typeof decodedToken.email !== "string" ||
    decodedToken.email_verified !== true
  ) {
    const error = new Error("A verified Firebase Google identity is required.");
    error.statusCode = 401;
    throw error;
  }

  const email = normalizeEmail(decodedToken.email);
  if (!email || email.length > 254) {
    const error = new Error("A verified Firebase Google identity is required.");
    error.statusCode = 401;
    throw error;
  }

  return {
    sub: googleId,
    email,
    email_verified: true,
    name: decodedToken.name,
  };
}

function handleFirebaseIdentityError(error, res, next, message) {
  if (
    error.statusCode === 503 ||
    firebaseNetworkErrorCodes.has(error.code) ||
    firebaseServiceErrorCodes.has(error.code)
  ) {
    error.statusCode = 503;
    return next(error);
  }

  if (error.statusCode === 401 || invalidFirebaseTokenCodes.has(error.code)) {
    return res.status(401).json({
      success: false,
      message,
    });
  }

  return next(error);
}

function setAuthCookie(res, user) {
  const token = jwt.sign(
    { userId: String(user._id) },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
  res.cookie("token", token, {
    ...getAuthCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = isProduction
    ? "none"
    : process.env.COOKIE_SAME_SITE || "lax";
  if (!["strict", "lax", "none"].includes(sameSite)) {
    throw new Error("COOKIE_SAME_SITE must be strict, lax, or none.");
  }
  return {
    httpOnly: true,
    secure: isProduction || sameSite === "none",
    sameSite,
    path: "/",
  };
}

const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body || {};

    if (role !== undefined && role !== "customer") {
      return res.status(403).json({
        success: false,
        message: "Public registration can only create customer accounts.",
      });
    }

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required.",
      });
    }

    if (name.trim().length > 100 || email.trim().length > 254) {
      return res.status(400).json({
        success: false,
        message: "Name or email exceeds the allowed length.",
      });
    }

    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 6 and 128 characters.",
      });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    if (getConfiguredAdminEmail() && normalizedEmail === getConfiguredAdminEmail()) {
      return res.status(403).json({
        success: false,
        message: "This email must use verified Google authentication.",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: "customer",
    });

    res.status(201).json({
      success: true,
      message: "Registration successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    next(error);
  }
};


const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password ||
      password.length > 128 ||
      email.trim().length > 254
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (
      !user ||
      user.isActive === false ||
      typeof user.password !== "string" ||
      !(await user.comparePassword(password))
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    setAuthCookie(res, user);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

const firebaseGoogleLogin = async (req, res, next) => {
  const { idToken } = req.body || {};
  if (typeof idToken !== "string" || !idToken.trim() || idToken.length > 10000) {
    return res.status(400).json({
      success: false,
      message: "A valid Firebase ID token is required.",
    });
  }

  let identity;
  try {
    identity = await verifyFirebaseGoogleIdentity(idToken);
  } catch (error) {
    return handleFirebaseIdentityError(
      error,
      res,
      next,
      "Firebase identity could not be verified."
    );
  }

  const email = identity.email;
  try {
    let user = await User.findOne({ googleId: identity.sub });
    if (user) {
      if (normalizeEmail(user.email) !== email) {
        return res.status(403).json({
          success: false,
          message: "The Google identity does not match this account.",
        });
      }
    } else {
      user = await User.findOne({ email });
      if (user) {
        return res.status(409).json({
          success: false,
          message: "Sign in to this account with its existing method before linking Google.",
        });
      }

      const isConfiguredAdmin =
        Boolean(getConfiguredAdminEmail()) && email === getConfiguredAdminEmail();
      user = await User.create({
        name: typeof identity.name === "string" && identity.name.trim()
          ? identity.name.trim().slice(0, 100)
          : email,
        email,
        googleId: identity.sub,
        role: isConfiguredAdmin ? "admin" : "customer",
      });
    }

    const isConfiguredAdmin =
      Boolean(getConfiguredAdminEmail()) && email === getConfiguredAdminEmail();
    if (user.role === "admin" && !isConfiguredAdmin) {
      return res.status(403).json({
        success: false,
        message: "This admin account must use its existing approved login method.",
      });
    }
    if (isConfiguredAdmin && user.role !== "admin") {
      user.role = "admin";
      await user.save();
    }
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "This account is disabled. Contact support.",
      });
    }

    setAuthCookie(res, user);
    return res.status(200).json({
      success: true,
      message: "Google login successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This Google identity or email is already registered.",
      });
    }
    return next(error);
  }
};

const linkFirebaseGoogleAccount = async (req, res, next) => {
  const { idToken } = req.body || {};
  if (typeof idToken !== "string" || !idToken.trim() || idToken.length > 10000) {
    return res.status(400).json({
      success: false,
      message: "A valid Firebase ID token is required.",
    });
  }

  let identity;
  try {
    identity = await verifyFirebaseGoogleIdentity(idToken);
  } catch (error) {
    return handleFirebaseIdentityError(
      error,
      res,
      next,
      "Firebase identity could not be verified."
    );
  }

  try {
    const user = await User.findById(req.userId).select("+googleId");
    if (!user || normalizeEmail(user.email) !== normalizeEmail(identity.email)) {
      return res.status(403).json({
        success: false,
        message: "Google can only be linked to the authenticated account with the same verified email.",
      });
    }
    if (user.googleId && user.googleId !== identity.sub) {
      return res.status(409).json({
        success: false,
        message: "A different Google identity is already linked to this account.",
      });
    }
    const configuredAdminEmail = getConfiguredAdminEmail();
    if (user.role === "admin" && normalizeEmail(user.email) !== configuredAdminEmail) {
      return res.status(403).json({
        success: false,
        message: "This admin account cannot be linked to Google.",
      });
    }

    const existingIdentity = await User.findOne({ googleId: identity.sub });
    if (existingIdentity && String(existingIdentity._id) !== String(user._id)) {
      return res.status(409).json({
        success: false,
        message: "This Google identity is already linked to another account.",
      });
    }

    user.googleId = identity.sub;
    if (configuredAdminEmail && normalizeEmail(user.email) === configuredAdminEmail) {
      user.role = "admin";
    }
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Google identity linked successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This Google identity is already linked to another account.",
      });
    }
    return next(error);
  }
};


const getMe = async (req, res, next) => {
  try {
    const user = req.authUser || (await User.findById(req.userId));

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        sellerApplicationStatus: user.sellerApplication?.status || "none",
      },
    });
  } catch (error) {
    next(error);
  }
};
const logoutUser = (req, res) => {
  res.clearCookie("token", getAuthCookieOptions());

  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};

module.exports = {
  registerUser,
  loginUser,
  firebaseGoogleLogin,
  linkFirebaseGoogleAccount,
  getMe,
  logoutUser,
};
