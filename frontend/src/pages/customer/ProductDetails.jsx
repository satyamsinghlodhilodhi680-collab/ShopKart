
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useCart } from "../../hooks/useCart";
import { useAuth } from "../../hooks/useAuth.js";
import ProductCard, { ProductCardSkeleton } from "../../components/ProductCard.jsx";
import ProductReviews from "../../components/ProductReviews.jsx";
import {
  ShoppingBag,
  Heart,
  Star,
  Truck,
  ShieldCheck,
  RotateCcw,
  Minus,
  Plus,
  ArrowLeft,
  LoaderCircle,
} from "lucide-react";
import api from "../../api/axios";
import { useWishlist } from "../../hooks/useWishlist.js";
import { recordRecentlyViewedProduct } from "../../utils/recentlyViewed.js";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { toggleWishlist, isWishlisted, error: wishlistError } = useWishlist();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [priceHistory, setPriceHistory] = useState([]);
  const [historyMessage, setHistoryMessage] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [trackedProductId, setTrackedProductId] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [trackingNotice, setTrackingNotice] = useState("");
  const [relatedState, setRelatedState] = useState({
    productId: "",
    products: [],
    loading: true,
    error: "",
  });

  const chartPoints = useMemo(() => {
    if (priceHistory.length < 2) return "";
    const prices = priceHistory.map((entry) => entry.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || 1;
    return prices
      .map((price, index) => {
        const x = (index / (prices.length - 1)) * 100;
        const y = 90 - ((price - min) / span) * 80;
        return `${x},${y}`;
      })
      .join(" ");
  }, [priceHistory]);

  const updateProductReviewStats = useCallback((stats) => {
    setProduct((current) =>
      current ? { ...current, ...stats } : current
    );
  }, []);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/products/${id}`);
        const foundProduct = response.data.product;

        if (!foundProduct) {
          setError("This product is not available.");
          setProduct(null);
        } else {
          setProduct(foundProduct);
          recordRecentlyViewedProduct(foundProduct._id);
          setQuantity(1);
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Product load nahi ho paaya. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  useEffect(() => {
    let active = true;
    api
      .get(`/price-tracking/history/${id}`)
      .then((response) => {
        if (active && response.data.success) {
          setPriceHistory(response.data.history || []);
          setHistoryMessage(response.data.historyMessage || "");
        }
      })
      .catch(() => {
        if (active) setHistoryMessage("Price history is currently unavailable.");
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    if (user?.role !== "customer") return undefined;

    api
      .get("/price-tracking/tracked")
      .then((response) => {
        if (!active || !response.data.success) return;
        const tracked = (response.data.trackedProducts || []).find(
          (entry) => entry.product?._id === id
        );
        setTrackedProductId(tracked ? id : "");
        if (tracked) {
          setTargetPrice(
            tracked.targetPrice === null || tracked.targetPrice === undefined
              ? ""
              : String(tracked.targetPrice)
          );
        }
      })
      .catch((requestError) => {
        if (active) {
          setTrackingError(
            requestError.response?.data?.message ||
              "Your price tracking status could not be loaded."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [id, user?.role]);

  useEffect(() => {
    let active = true;
    api
      .get(`/products/related/${id}`)
      .then((response) => {
        if (active) {
          setRelatedState({
            productId: id,
            products: response.data.products || [],
            loading: false,
            error: "",
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setRelatedState({
            productId: id,
            products: [],
            loading: false,
            error:
              requestError.response?.data?.message ||
              "Related products are currently unavailable.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  const relatedLoading =
    relatedState.productId !== id || relatedState.loading;
  const relatedProducts =
    relatedState.productId === id ? relatedState.products : [];
  const relatedError =
    relatedState.productId === id ? relatedState.error : "";

  const isTracked = trackedProductId === id;

  async function handleTrackPrice(event) {
    event.preventDefault();
    setTrackingLoading(true);
    setTrackingError("");
    setTrackingNotice("");
    const parsedTarget = targetPrice === "" ? null : Number(targetPrice);
    if (parsedTarget !== null && (!Number.isFinite(parsedTarget) || parsedTarget < 0)) {
      setTrackingError("Enter a valid non-negative target price.");
      setTrackingLoading(false);
      return;
    }

    try {
      const response = await api.put(`/price-tracking/${id}`, {
        targetPrice: parsedTarget,
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to save price alert.");
      }
      setTrackedProductId(id);
      setTrackingNotice(
        parsedTarget === null
          ? "Price tracking enabled. No target-price alert is set."
          : response.data.isTargetReached
            ? "Your target price has already been reached."
            : "Price alert saved. You can review tracked products in your profile."
      );
    } catch (requestError) {
      setTrackingError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Price tracking could not be saved."
      );
    } finally {
      setTrackingLoading(false);
    }
  }

  async function handleUntrackPrice() {
    setTrackingLoading(true);
    setTrackingError("");
    setTrackingNotice("");
    try {
      const response = await api.delete(`/price-tracking/${id}`);
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to stop price tracking.");
      }
      setTrackedProductId("");
      setTargetPrice("");
      setTrackingNotice("Price tracking removed.");
    } catch (requestError) {
      setTrackingError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Price tracking could not be removed."
      );
    } finally {
      setTrackingLoading(false);
    }
  }

 function handleAddToCart() {
  if (!product || stock <= 0 || quantity > stock) return;

  try {
    if (addToCart(product, quantity)) {
      setMessage("Product added to your cart!");
    }
  } catch {
    setMessage("Cart update nahi ho paaya. Please try again.");
  }
}

  function handleBuyNow() {
    if (!product || stock <= 0 || quantity > stock) return;
    if (addToCart(product, quantity)) navigate("/checkout");
  }
  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center gap-3 bg-slate-50 text-slate-600">
        <LoaderCircle className="h-6 w-6 animate-spin" />
        Loading product...
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="min-h-[60vh] bg-slate-50 px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-slate-300" />

        <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
          Product not found
        </h1>

        <p className="mt-2 text-slate-500">
          {error || "This product is unavailable."}
        </p>

        <Link
          to="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>
      </main>
    );
  }

  const price = Number(product.price || 0);
  const stock = Number(product.stock || 0);
  const category =
    typeof product.category === "object"
      ? product.category?.name || "General"
      : product.category || "General";

  return (
    <main className="min-h-screen bg-shop-canvas">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/products"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-shop-orange"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>

        <div className="mt-6 grid gap-8 rounded-[1.75rem] border border-shop-line bg-white p-4 shadow-[0_12px_36px_rgba(20,40,63,0.06)] sm:p-6 md:grid-cols-2 md:gap-10 lg:p-8">
          <div data-gsap-item className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#f7f8fa] md:sticky md:top-36">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                fetchPriority="high"
                className="h-full w-full object-contain p-6 sm:p-10"
              />
            ) : (
              <ShoppingBag className="h-20 w-20 text-slate-400" />
            )}
          </div>

          <div data-gsap-item className="flex flex-col py-2">
            <span className="w-fit rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-800">
              {category}
            </span>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-shop-navy sm:text-4xl">
              {product.name}
            </h1>
            {product.brand && (
              <p className="mt-2 text-sm font-semibold text-slate-600">
                Brand: {product.brand}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <span className="text-sm text-slate-600">
                {Number(product.numReviews) > 0
                  ? `${Number(product.averageRating).toFixed(2)} / 5 from ${product.numReviews} ${
                      product.numReviews === 1 ? "review" : "reviews"
                    }`
                  : "No reviews yet"}
              </span>
              <a
                href="#product-reviews"
                className="text-sm font-semibold text-shop-orange underline underline-offset-4"
              >
                Read or write a review
              </a>
            </div>

            <p className="mt-6 text-3xl font-extrabold tracking-tight text-shop-navy">
              ₹{price.toLocaleString("en-IN")}
            </p>

            {user?.role === "customer" && (
              <form
                onSubmit={handleTrackPrice}
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4"
              >
                <h2 className="font-bold text-slate-900">
                  Track this product&apos;s price
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Set a target price to see when the current price reaches your goal.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <label className="sr-only" htmlFor="price-target">
                    Target price in rupees
                  </label>
                  <input
                    id="price-target"
                    type="number"
                    min="0"
                    step="0.01"
                    value={targetPrice}
                    onChange={(event) => setTargetPrice(event.target.value)}
                    placeholder="Target price (optional)"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
                  >
                    {trackingLoading ? "Saving..." : isTracked ? "Update alert" : "Track price"}
                  </button>
                  {isTracked && (
                    <button
                      type="button"
                      onClick={handleUntrackPrice}
                      disabled={trackingLoading}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-60"
                    >
                      Stop tracking
                    </button>
                  )}
                </div>
                {trackingError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {trackingError}
                  </p>
                )}
                {trackingNotice && (
                  <p role="status" className="mt-2 text-sm text-green-800">
                    {trackingNotice}
                  </p>
                )}
              </form>
            )}

            <p className="mt-5 whitespace-pre-line leading-7 text-slate-600">
              {product.description || "No description available."}
            </p>

            <p className="mt-4 text-sm text-slate-600">
              Seller:{" "}
              <span className="font-semibold text-slate-900">
                {product.seller?.name || "Seller"}
              </span>
            </p>

            <p
              className={`mt-2 text-sm font-semibold ${
                stock > 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {stock > 0 ? `${stock} available in stock` : "Out of stock"}
            </p>

            <div className="mt-7 flex items-center gap-4">
              <span className="font-semibold text-slate-800">
                Quantity
              </span>

              <div className="flex items-center rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.max(1, q - 1))
                  }
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="p-3 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>

                <span className="min-w-10 text-center font-bold">
                  {quantity}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(stock, 10, q + 1))
                  }
                  disabled={quantity >= Math.min(stock, 10)}
                  aria-label="Increase quantity"
                  className="p-3 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Total:{" "}
              <span className="font-bold text-slate-900">
                ₹{(price * quantity).toLocaleString("en-IN")}
              </span>
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={stock <= 0}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-shop-navy px-4 py-3 font-bold text-white transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <ShoppingBag className="h-5 w-5" />
                {stock > 0 ? "Add to cart" : "Out of stock"}
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                disabled={stock <= 0}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-shop-navy px-4 py-3 font-bold text-shop-navy transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400"
              >
                Buy now
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-label={isWishlisted(product._id) ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={isWishlisted(product._id)}
                className="flex min-h-12 w-12 items-center justify-center rounded-xl border border-shop-line text-shop-navy transition hover:border-rose-300 hover:text-rose-600"
              >
                <Heart className={`h-5 w-5 ${isWishlisted(product._id) ? "fill-rose-500 text-rose-500" : ""}`} />
              </button>
            </div>
            {wishlistError && user?.role === "customer" && (
              <p role="alert" className="mt-2 text-sm text-rose-700">{wishlistError}</p>
            )}

            {message && (
              <p
                role="status"
                className="mt-3 rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-700"
              >
                {message}
              </p>
            )}

            <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
              <div className="flex items-start gap-2 text-sm text-slate-600">
                <Truck className="h-5 w-5 shrink-0 text-slate-800" />
                <span>Delivery information at checkout</span>
              </div>

              <div className="flex items-start gap-2 text-sm text-slate-600">
                <ShieldCheck className="h-5 w-5 shrink-0 text-slate-800" />
                <span>Secure shopping experience</span>
              </div>

              <div className="flex items-start gap-2 text-sm text-slate-600">
                <RotateCcw className="h-5 w-5 shrink-0 text-slate-800" />
                <span>Check return policy before ordering</span>
              </div>
            </div>
            {(product.specifications || product.warranty || product.returnPolicy) && (
              <section className="mt-7 rounded-2xl border border-shop-line bg-shop-canvas p-5">
                <h2 className="font-bold text-shop-navy">Product information</h2>
                <dl className="mt-3 space-y-3 text-sm">
                  {product.specifications && (
                    <div><dt className="font-semibold text-slate-700">Specifications</dt><dd className="mt-1 whitespace-pre-line text-slate-600">{product.specifications}</dd></div>
                  )}
                  {product.warranty && (
                    <div><dt className="font-semibold text-slate-700">Warranty</dt><dd className="mt-1 text-slate-600">{product.warranty}</dd></div>
                  )}
                  {product.returnPolicy && (
                    <div><dt className="font-semibold text-slate-700">Return policy</dt><dd className="mt-1 text-slate-600">{product.returnPolicy}</dd></div>
                  )}
                </dl>
              </section>
            )}
            <section className="mt-8 rounded-2xl border border-shop-line bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-xl font-extrabold text-slate-900">Observed price history</h2>
              <p className="mt-1 text-sm text-slate-500">
                ShopKart records price snapshots when a product is created or its seller changes the price. Earlier prices are not available.
              </p>
              {priceHistory.length >= 2 && (
                <div className="mt-5 rounded-xl bg-slate-50 p-3">
                  <svg
                    viewBox="0 0 100 100"
                    role="img"
                    aria-label="Chart of recorded product prices over time"
                    className="h-48 w-full overflow-visible"
                    preserveAspectRatio="none"
                  >
                    <polyline
                      points={chartPoints}
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </div>
              )}
              {priceHistory.length > 0 ? (
                <>
                  <div className="mt-4 flex flex-wrap gap-4 text-sm">
                    <p className="text-slate-600">
                      Lowest recorded:{" "}
                      <strong className="text-slate-900">
                        ₹{Math.min(...priceHistory.map((entry) => entry.price)).toLocaleString("en-IN")}
                      </strong>
                    </p>
                    <p className="text-slate-600">
                      Highest recorded:{" "}
                      <strong className="text-slate-900">
                        ₹{Math.max(...priceHistory.map((entry) => entry.price)).toLocaleString("en-IN")}
                      </strong>
                    </p>
                  </div>
                  <ol className="mt-4 divide-y divide-slate-100">
                    {[...priceHistory].reverse().slice(0, 10).map((snapshot, index) => (
                      <li
                        key={`${snapshot.recordedAt}-${index}`}
                        className="flex items-center justify-between gap-4 py-3 text-sm"
                      >
                        <time dateTime={snapshot.recordedAt} className="text-slate-600">
                          {new Date(snapshot.recordedAt).toLocaleString()}
                        </time>
                        <strong className="text-slate-900">
                          ₹{Number(snapshot.price).toLocaleString("en-IN")}
                        </strong>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                  {historyMessage || "No recorded price changes are available yet."}
                </p>
              )}
            </section>
          </div>
        </div>
        <ProductReviews
          productId={id}
          onStatsChange={updateProductReviewStats}
        />
        <section className="mt-10" aria-labelledby="related-products-heading">
          <div className="mb-5">
            <p className="text-sm font-bold uppercase tracking-wider text-amber-600">
              Similar finds
            </p>
            <h2
              id="related-products-heading"
              className="mt-1 text-2xl font-extrabold text-slate-900"
            >
              Related Products
            </h2>
          </div>
          {relatedLoading ? (
            <div
              aria-label="Loading related products"
              aria-busy="true"
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : relatedError ? (
            <p role="status" className="rounded-xl bg-white p-5 text-sm text-slate-600">
              {relatedError}
            </p>
          ) : relatedProducts.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((relatedProduct) => (
                <ProductCard
                  key={relatedProduct._id}
                  product={relatedProduct}
                  onAddToCart={addToCart}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-white p-5 text-sm text-slate-600">
              No in-stock related products are available right now.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
