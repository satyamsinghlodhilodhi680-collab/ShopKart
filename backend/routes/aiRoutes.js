const express = require("express");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
const aiRateLimit = require("../middleware/aiRateLimit");
const {
  chat,
  getConversationHistory,
} = require("../controllers/aiShoppingController");

const router = express.Router();

router.use(optionalAuthMiddleware);
router.post("/chat", aiRateLimit, chat);
router.get("/conversations/:conversationId", getConversationHistory);

module.exports = router;
