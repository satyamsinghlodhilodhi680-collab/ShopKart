const mongoose = require("mongoose");
const crypto = require("crypto");
const {
  processMessage,
  getConversation,
} = require("../services/aiShoppingService");

function setGuestCookie(res, guestId) {
  if (!guestId) return;
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = (
    process.env.COOKIE_SAME_SITE || "lax"
  ).toLowerCase();
  res.cookie("aiGuestId", guestId, {
    httpOnly: true,
    secure: isProduction,
    sameSite: ["lax", "strict", "none"].includes(sameSite)
      ? sameSite
      : "lax",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

const chat = async (req, res, next) => {
  try {
    if (
      !req.body ||
      typeof req.body.message !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Message is required.",
      });
    }

    const message = req.body.message.trim();
    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty.",
      });
    }
    if (message.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Message must be 1000 characters or fewer.",
      });
    }

    const conversationId =
      typeof req.body.conversationId === "string"
        ? req.body.conversationId.trim()
        : undefined;
    if (
      conversationId &&
      (!mongoose.isValidObjectId(conversationId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const guestId =
      req.userId
        ? null
        : (
            typeof req.cookies?.aiGuestId === "string" &&
            /^[a-f\d]{64}$/i.test(req.cookies.aiGuestId)
              ? req.cookies.aiGuestId
              : crypto.randomBytes(32).toString("hex")
          );

    const result = await processMessage(
      req,
      conversationId,
      message,
      guestId
    );
    setGuestCookie(res, result.guestId);

    return res.status(result.statusCode).json({
      success: result.success,
      conversationId: result.conversationId,
      reply: result.reply,
      products: result.products,
      suggestions: result.suggestions,
    });
  } catch (error) {
    return next(error);
  }
};

const getConversationHistory = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }
    const result = await getConversation(req, req.params.conversationId);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

module.exports = { chat, getConversationHistory };
