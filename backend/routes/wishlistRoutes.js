const express = require("express");
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} = require("../controllers/wishlistController");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const router = express.Router();

router.use(authMiddleware, authorizeRoles("customer"));
router.get("/", getWishlist);
router.post("/:productId", addToWishlist);
router.delete("/:productId", removeFromWishlist);

module.exports = router;
