
const express = require("express");
const router = express.Router();

const { authMiddleware, authorizeRoles } = require("../middleware/authMiddileware");
const {
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
   deleteProduct,
     getAllActiveProducts,
     getRelatedProducts,
     getRecentlyViewedProducts,
  getActiveProductById,
  getActiveProductCategories,
  compareActiveProducts,
  explainActiveProductComparison,
} = require("../controllers/productController");
const { searchByImage } = require("../controllers/visualSearchController");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
const {
  createProductReview,
  getProductReviews,
} = require("../controllers/reviewsController");
router.post(
  "/compare/explanations",
  authMiddleware,
  authorizeRoles("customer"),
  explainActiveProductComparison
);
router.get("/compare", compareActiveProducts);
router.post(
  "/visual-search",
  authMiddleware,
  authorizeRoles("customer"),
  searchByImage
);
router.get("/categories", getActiveProductCategories);
router.get("/all", getAllActiveProducts);
router.get("/recently-viewed", getRecentlyViewedProducts);
router.get("/related/:id", getRelatedProducts);
router.get("/:id/reviews", optionalAuthMiddleware, getProductReviews);
router.post(
  "/:id/reviews",
  authMiddleware,
  authorizeRoles("customer"),
  createProductReview
);
router.get(
  "/my-products",
  authMiddleware,
  authorizeRoles("seller"),
  getMyProducts
);
router.get(
  "/my-products/:id",
  authMiddleware,
  authorizeRoles("seller"),
  getMyProductById
);
router.get("/:id", getActiveProductById);
router.post(
  "/",
  authMiddleware,
  authorizeRoles("seller"),
  createProduct
);
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles("seller"),
  updateProduct
);

router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("seller"),
  deleteProduct
);
module.exports = router;
