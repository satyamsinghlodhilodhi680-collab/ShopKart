const EXCLUDED_ORDER_STATUSES = [
  "awaiting_payment",
  "payment_verification_pending",
  "payment_issue",
  "expired",
  "pending_payment",
  "cancelled",
];

function eligibleOrderMatch(extraMatch = {}) {
  return {
    ...extraMatch,
    orderStatus: { $nin: EXCLUDED_ORDER_STATUSES },
    $or: [
      { paymentMethod: "cod", paymentStatus: { $ne: "failed" } },
      { paymentStatus: "paid" },
    ],
  };
}

module.exports = { eligibleOrderMatch };
