const Order = require("../models/order");

const defaultInstructions =
  "Scan the QR code in your UPI app and pay the exact order amount. Orders are confirmed only after an administrator verifies the transaction against merchant records.";

function createConfigurationError() {
  const error = new Error("UPI QR payments are not configured.");
  error.statusCode = 503;
  return error;
}

function getUpiPaymentConfig() {
  const merchantUpiId = process.env.UPI_MERCHANT_VPA?.trim();
  const merchantName = process.env.UPI_MERCHANT_NAME?.trim();
  const qrImageUrl = process.env.UPI_QR_IMAGE_URL?.trim();
  const instructions =
    process.env.UPI_PAYMENT_INSTRUCTIONS?.trim() || defaultInstructions;

  if (
    !merchantUpiId ||
    merchantUpiId.length > 254 ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]*@[A-Za-z][A-Za-z0-9.-]*$/.test(merchantUpiId) ||
    !merchantName ||
    merchantName.length > 100 ||
    !qrImageUrl ||
    !/^\/[A-Za-z0-9/_\-.]+$/.test(qrImageUrl) ||
    qrImageUrl.includes("..") ||
    instructions.length > 500
  ) {
    throw createConfigurationError();
  }

  return {
    merchantUpiId,
    merchantName,
    qrImageUrl,
    instructions,
  };
}

async function expireAbandonedUpiOrders(now = new Date()) {
  return Order.updateMany(
    {
      paymentMethod: "upi_qr",
      paymentStatus: { $in: ["pending", "rejected"] },
      orderStatus: { $in: ["awaiting_payment", "payment_issue"] },
      paymentExpiresAt: { $lte: now },
    },
    {
      $set: {
        paymentStatus: "expired",
        orderStatus: "expired",
      },
    }
  );
}

module.exports = {
  getUpiPaymentConfig,
  expireAbandonedUpiOrders,
};
