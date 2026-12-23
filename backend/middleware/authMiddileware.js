
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user");

const authMiddleware = async (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Please login to continue.",
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session. Please login again.",
    });
  }

  if (
    !decoded ||
    typeof decoded !== "object" ||
    typeof decoded.userId !== "string" ||
    !mongoose.isValidObjectId(decoded.userId)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session. Please login again.",
    });
  }

  try {
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "This account is disabled. Contact support.",
      });
    }

    req.userId = String(user._id);
    req.userRole = user.role;
    req.authUser = user;

    return next();
  } catch (error) {
    return next(error);
  }
};

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const hasAllowedRole = allowedRoles.includes(req.userRole);
    const isApprovedSeller =
      req.userRole !== "seller" ||
      req.authUser?.sellerApplication?.status === "approved";

    if (!hasAllowedRole || !isApprovedSeller) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You are not authorized.",
      });
    }

    next();
  };
};

module.exports = {
  authMiddleware,
  authorizeRoles,
};
