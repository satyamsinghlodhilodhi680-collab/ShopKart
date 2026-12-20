const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user");

async function optionalAuthMiddleware(req, res, next) {
  req.userId = null;
  req.userRole = null;
  req.authUser = null;

  const token = req.cookies?.token;
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (
      !decoded ||
      typeof decoded !== "object" ||
      typeof decoded.userId !== "string" ||
      !mongoose.isValidObjectId(decoded.userId)
    ) {
      return next();
    }

    const user = await User.findById(decoded.userId);
    if (!user || user.isActive === false) return next();

    req.userId = String(user._id);
    req.userRole = user.role;
    req.authUser = user;
  } catch {
    // Invalid sessions remain guests; private assistant tools stay denied.
  }

  return next();
}

module.exports = optionalAuthMiddleware;
