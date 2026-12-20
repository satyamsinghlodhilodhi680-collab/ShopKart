const express = require("express");
const {
  getAccount,
  updateProfile,
  addAddress,
  deleteAddress,
} = require("../controllers/accountController");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");

const router = express.Router();

router.use(authMiddleware, authorizeRoles("customer"));
router.get("/", getAccount);
router.patch("/profile", updateProfile);
router.post("/addresses", addAddress);
router.delete("/addresses/:addressId", deleteAddress);

module.exports = router;
