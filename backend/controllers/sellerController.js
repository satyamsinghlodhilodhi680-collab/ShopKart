const mongoose = require("mongoose");
const User = require("../models/user");
const asyncHandler = require("../utils/asyncHandler");

const submitSellerApplication = asyncHandler(async (req, res) => {
  const { businessName } = req.body || {};
  const fields = Object.keys(req.body || {});
  if (
    fields.length !== 1 ||
    fields[0] !== "businessName" ||
    typeof businessName !== "string" ||
    !businessName.trim() ||
    businessName.trim().length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "A business name of up to 100 characters is required.",
    });
  }

  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }
  if (user.role !== "customer") {
    return res.status(403).json({
      success: false,
      message: "Only customer accounts can apply to become a seller.",
    });
  }
  if (user.sellerApplication?.status === "pending") {
    return res.status(409).json({
      success: false,
      message: "A seller application is already awaiting review.",
    });
  }

  user.sellerApplication = {
    status: "pending",
    businessName: businessName.trim(),
    submittedAt: new Date(),
  };
  await user.save();

  return res.status(201).json({
    success: true,
    message: "Seller application submitted for admin approval.",
    sellerApplication: user.sellerApplication,
  });
});

const getPendingSellerApplications = asyncHandler(async (_req, res) => {
  const applications = await User.find({
    "sellerApplication.status": "pending",
    role: "customer",
  })
    .select("name email sellerApplication submittedAt createdAt")
    .sort({ "sellerApplication.submittedAt": 1 });

  return res.status(200).json({
    success: true,
    count: applications.length,
    applications,
  });
});

const reviewSellerApplication = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { status } = req.body || {};
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ success: false, message: "Invalid user ID." });
  }
  if (
    Object.keys(req.body || {}).length !== 1 ||
    !["approved", "rejected"].includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Application status must be approved or rejected.",
    });
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "Applicant not found." });
  }
  if (user.role !== "customer" || user.sellerApplication?.status !== "pending") {
    return res.status(409).json({
      success: false,
      message: "Only pending customer applications can be reviewed.",
    });
  }

  user.sellerApplication.status = status;
  if (status === "approved") user.role = "seller";
  await user.save();

  return res.status(200).json({
    success: true,
    message: status === "approved" ? "Seller application approved." : "Seller application rejected.",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      sellerApplication: user.sellerApplication,
    },
  });
});

module.exports = {
  submitSellerApplication,
  getPendingSellerApplications,
  reviewSellerApplication,
};
