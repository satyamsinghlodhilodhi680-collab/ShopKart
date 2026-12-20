const express = require("express");
const {
  authMiddleware,
  authorizeRoles,
} = require("../middleware/authMiddileware");
const {
  getCopilotAnalytics,
  generateCopilotInsights,
  suggestProductDescription,
} = require("../controllers/sellerCopilotController");

const router = express.Router();

router.use(authMiddleware, authorizeRoles("seller"));
router.get("/", getCopilotAnalytics);
router.post("/insights", generateCopilotInsights);
router.post("/products/:productId/description", suggestProductDescription);

module.exports = router;
