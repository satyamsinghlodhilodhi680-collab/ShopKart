const express = require("express");
const {
  getPriceHistory,
  getTrackedProducts,
  trackProduct,
  untrackProduct,
} = require("../controllers/priceTrackingController");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const router = express.Router();

router.get("/history/:productId", getPriceHistory);
router.use(authMiddleware, authorizeRoles("customer"));
router.get("/tracked", getTrackedProducts);
router.put("/:productId", trackProduct);
router.delete("/:productId", untrackProduct);

module.exports = router;
