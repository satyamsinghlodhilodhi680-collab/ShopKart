const express = require("express");
const router = express.Router();

const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");
const {
  updateOwnReview,
  deleteOwnReview,
} = require("../controllers/reviewsController");

router.put(
  "/:reviewId",
  authMiddleware,
  authorizeRoles("customer"),
  updateOwnReview
);
router.delete(
  "/:reviewId",
  authMiddleware,
  authorizeRoles("customer"),
  deleteOwnReview
);

module.exports = router;
