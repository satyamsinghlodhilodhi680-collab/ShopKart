const mongoose = require("mongoose");
const User = require("../models/user");
const asyncHandler = require("../utils/asyncHandler");

const MAX_ADDRESSES = 10;

const addressFields = [
  "label",
  "fullName",
  "phone",
  "address",
  "city",
  "state",
  "pincode",
];

function validateAddress(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Address details are required.";
  }

  const unexpectedField = Object.keys(input).find(
    (field) => !addressFields.includes(field) && field !== "isDefault"
  );
  if (unexpectedField) return `Unexpected address field: ${unexpectedField}.`;

  for (const field of ["fullName", "phone", "address", "city", "state", "pincode"]) {
    if (typeof input[field] !== "string" || !input[field].trim()) {
      return `${field} is required.`;
    }
  }

  if (input.fullName.trim().length > 100) return "Name must be 100 characters or fewer.";
  if (!/^[6-9]\d{9}$/.test(input.phone.trim())) return "Enter a valid 10-digit phone number.";
  if (input.address.trim().length > 250) return "Address must be 250 characters or fewer.";
  if (input.city.trim().length > 100 || input.state.trim().length > 100) {
    return "City and state must be 100 characters or fewer.";
  }
  if (!/^\d{6}$/.test(input.pincode.trim())) return "Enter a valid 6-digit pincode.";
  if (input.label !== undefined && (typeof input.label !== "string" || input.label.trim().length > 30)) {
    return "Address label must be 30 characters or fewer.";
  }
  if (input.isDefault !== undefined && typeof input.isDefault !== "boolean") {
    return "isDefault must be a boolean.";
  }

  return "";
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    role: user.role,
    addresses: user.addresses || [],
  };
}

const getAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  return res.status(200).json({ success: true, user: serializeUser(user) });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body || {};
  const fields = Object.keys(req.body || {});
  if (fields.some((field) => !["name", "phone"].includes(field))) {
    return res.status(400).json({ success: false, message: "Only name and phone can be updated." });
  }

  if (fields.length === 0) {
    return res.status(400).json({ success: false, message: "Provide a profile field to update." });
  }

  if (name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > 100)) {
    return res.status(400).json({ success: false, message: "Name is required and must be 100 characters or fewer." });
  }

  if (phone !== undefined && phone !== "" && (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone.trim()))) {
    return res.status(400).json({ success: false, message: "Enter a valid 10-digit phone number." });
  }

  const changes = {};
  if (name !== undefined) changes.name = name.trim();
  if (phone !== undefined) changes.phone = phone.trim();

  const user = await User.findByIdAndUpdate(req.userId, { $set: changes }, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  return res.status(200).json({
    success: true,
    message: "Profile updated.",
    user: serializeUser(user),
  });
});

const addAddress = asyncHandler(async (req, res) => {
  const validationError = validateAddress(req.body);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }
  if (user.addresses.length >= MAX_ADDRESSES) {
    return res.status(400).json({
      success: false,
      message: `You can save up to ${MAX_ADDRESSES} addresses.`,
    });
  }

  const shouldBeDefault = req.body.isDefault === true || user.addresses.length === 0;
  if (shouldBeDefault) user.addresses.forEach((address) => { address.isDefault = false; });
  const address = user.addresses.create({
    ...req.body,
    label: req.body.label?.trim() || "Home",
    isDefault: shouldBeDefault,
  });
  user.addresses.push(address);
  await user.save();

  return res.status(201).json({
    success: true,
    message: "Address saved.",
    address: user.addresses.id(address._id),
  });
});

const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  if (!mongoose.isValidObjectId(addressId)) {
    return res.status(400).json({ success: false, message: "Invalid address ID." });
  }

  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  const address = user.addresses.id(addressId);
  if (!address) {
    return res.status(404).json({ success: false, message: "Address not found." });
  }

  const wasDefault = address.isDefault;
  address.deleteOne();
  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }
  await user.save();

  return res.status(200).json({ success: true, message: "Address deleted." });
});

module.exports = {
  getAccount,
  updateProfile,
  addAddress,
  deleteAddress,
  validateAddress,
  MAX_ADDRESSES,
};
