
const express = require("express");
const {
  registerUser,
  loginUser,
  firebaseGoogleLogin,
  linkFirebaseGoogleAccount,
  getMe,
  logoutUser,
} = require("../controllers/authController");
const { authMiddleware, authorizeRoles } = require("../middleware/authMiddileware");
const { submitSellerApplication } = require("../controllers/sellerController");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/firebase/google", firebaseGoogleLogin);
router.post(
  "/firebase/google/link",
  authMiddleware,
  linkFirebaseGoogleAccount
);
router.post(
  "/seller-application",
  authMiddleware,
  authorizeRoles("customer"),
  submitSellerApplication
);
router.get("/me", authMiddleware, getMe);

router.post("/logout", logoutUser);

module.exports = router;
