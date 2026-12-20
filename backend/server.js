
require("dotenv").config();

const express = require("express");
const connectDB = require("./config/db");
const orderRoutes = require("./routes/orderRoutes");
const errorMiddleware = require("./middleware/errorMiddleware");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const productRoutes = require("./routes/productRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const accountRoutes = require("./routes/accountRoutes");
const priceTrackingRoutes = require("./routes/priceTrackingRoutes");
const sellerCopilotRoutes = require("./routes/sellerCopilotRoutes");
const aiRoutes = require("./routes/aiRoutes");
const cors = require("cors");
const app = express();

const cookieParser = require("cookie-parser");
const { csrfProtection, getAllowedOrigins } = require("./middleware/csrfMiddleware");

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || getAllowedOrigins().has(origin)) {
        return callback(null, true);
      }
      const error = new Error("Origin is not allowed by CORS.");
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "6mb" }));
app.use(cookieParser());
app.use(csrfProtection);



app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Backend API is working",
  });
});



app.use("/api/orders", orderRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/products", productRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/price-tracking", priceTrackingRoutes);
app.use("/api/seller/copilot", sellerCopilotRoutes);
app.use("/api/ai", aiRoutes);





app.use(errorMiddleware);

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to connect to MongoDB:", error.message);
    process.exit(1);
  });
