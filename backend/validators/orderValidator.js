
function validateOrder(req, res, next) {
  const {
    fullName,
    phone,
    address,
    city,
    state,
    pincode,
    items,
    paymentMethod,
  } = req.body;

  const requiredTextFields = [
    fullName,
    phone,
    address,
    city,
    state,
    pincode,
  ];

  if (
    !requiredTextFields.every(
      (value) => typeof value === "string" && value.trim()
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "All delivery details are required.",
    });
  }

  if (!/^[6-9]\d{9}$/.test(phone.trim())) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid 10-digit Indian mobile number.",
    });
  }

  if (!/^\d{6}$/.test(pincode.trim())) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid 6-digit pincode.",
    });
  }

  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 50 ||
    !items.every((item) => item && typeof item === "object" && !Array.isArray(item))
  ) {
    return res.status(400).json({
      success: false,
      message: "Your cart is empty or contains too many invalid items.",
    });
  }

  if (!["cod", "upi_qr"].includes(paymentMethod)) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment method.",
    });
  }

  next();
}

module.exports = validateOrder;
