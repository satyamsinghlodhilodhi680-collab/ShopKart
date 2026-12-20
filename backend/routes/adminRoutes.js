const express = require("express");
const router = express.Router();

const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const {
  getAdminStats,
  getAllUsers,
  getAllProducts,
  getAllOrders,
} = require("../controllers/adminController");
const {
  getAdminReviews,
  moderateReview,
} = require("../controllers/reviewsController");
const {
  getPendingSellerApplications,
  reviewSellerApplication,
} = require("../controllers/sellerController");
const {
  getAdminPaymentStats,
  getAdminPayments,
  getAdminPaymentDetails,
  verifyUpiPayment,
  rejectUpiPayment,
} = require("../controllers/paymentController");

router.get(
  "/payments/stats",
  authMiddleware,
  authorizeRoles("admin"),
  getAdminPaymentStats
);
router.get(
  "/payments",
  authMiddleware,
  authorizeRoles("admin"),
  getAdminPayments
);
router.get(
  "/payments/:paymentId",
  authMiddleware,
  authorizeRoles("admin"),
  getAdminPaymentDetails
);
router.patch(
  "/payments/:paymentId/verify",
  authMiddleware,
  authorizeRoles("admin"),
  verifyUpiPayment
);
router.patch(
  "/payments/:paymentId/reject",
  authMiddleware,
  authorizeRoles("admin"),
  rejectUpiPayment
);

router.get(
  "/stats",
  authMiddleware,
  authorizeRoles("admin"),
  getAdminStats
);

router.get(
  "/users",
  authMiddleware,
  authorizeRoles("admin"),
  getAllUsers
);

router.get(
  "/products",
  authMiddleware,
  authorizeRoles("admin"),
  getAllProducts
);
router.get(
  "/orders",
  authMiddleware,
  authorizeRoles("admin"),
  getAllOrders
);
router.get(
  "/reviews",
  authMiddleware,
  authorizeRoles("admin"),
  getAdminReviews
);
router.patch(
  "/reviews/:reviewId",
  authMiddleware,
  authorizeRoles("admin"),
  moderateReview
);
router.get(
  "/seller-applications",
  authMiddleware,
  authorizeRoles("admin"),
  getPendingSellerApplications
);
router.patch(
  "/seller-applications/:userId",
  authMiddleware,
  authorizeRoles("admin"),
  reviewSellerApplication
);

module.exports = router;