
const express = require("express");
const {
  createOrder,
  createUpiOrder,
  getOrders,
  getOrderById,
  getSellerOrders,
  updateSellerOrderStatus,
} = require("../controllers/orderController");
const {
  getUpiConfiguration,
  submitUpiPaymentDetails,
  getCustomerPaymentHistory,
} = require("../controllers/paymentController");
const validateOrder = require("../validators/orderValidator");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const router = express.Router();

// Login required for all order APIs
router.use(authMiddleware);

router.get("/seller/orders", authorizeRoles("seller"), getSellerOrders);

router.patch(
  "/seller/orders/:orderId/items/:productId/status",
  authorizeRoles("seller"),
  updateSellerOrderStatus
);

router.get("/", authorizeRoles("customer"), getOrders);
router.get("/upi/config", authorizeRoles("customer"), getUpiConfiguration);
router.post(
  "/upi/order",
  authorizeRoles("customer"),
  validateOrder,
  createUpiOrder
);
router.get(
  "/:id/upi/payments",
  authorizeRoles("customer"),
  getCustomerPaymentHistory
);
router.post(
  "/:id/upi/payment",
  authorizeRoles("customer"),
  submitUpiPaymentDetails
);
router.get("/:id", authorizeRoles("customer"), getOrderById);
router.post("/", authorizeRoles("customer"), validateOrder, createOrder);

module.exports = router;
