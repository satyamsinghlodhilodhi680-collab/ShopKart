import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import ProductCard from "./ProductCard.jsx";
import { useCart } from "../hooks/useCart.js";
import { useWishlist } from "../hooks/useWishlist.js";
import { getRecentlyViewedProductIds } from "../utils/recentlyViewed.js";

export default function RecentlyViewedProducts({ className = "" }) {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  useEffect(() => {
    let active = true;

    const loadRecentlyViewed = async () => {
      const ids = getRecentlyViewedProductIds();
      if (!ids.length) {
        if (active) setProducts([]);
        return;
      }

      try {
        const response = await api.get("/products/recently-viewed", {
          params: { ids: ids.join(",") },
        });
        if (active && response.data.success) {
          setProducts(response.data.products || []);
          setError("");
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Recently viewed products are unavailable right now."
          );
        }
      }
    };

    loadRecentlyViewed();
    window.addEventListener("shopkart:recently-viewed", loadRecentlyViewed);
    window.addEventListener("storage", loadRecentlyViewed);
    return () => {
      active = false;
      window.removeEventListener("shopkart:recently-viewed", loadRecentlyViewed);
      window.removeEventListener("storage", loadRecentlyViewed);
    };
  }, []);

  if (!products.length && !error) return null;

  return (
    <section
      className={`mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8 ${className}`}
      aria-labelledby="recently-viewed-heading"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
            Pick up where you left off
          </p>
          <h2
            id="recently-viewed-heading"
            className="mt-2 text-2xl font-extrabold tracking-tight text-shop-navy"
          >
            Recently viewed
          </h2>
        </div>
        <Link
          to="/products"
          className="text-sm font-bold text-shop-navy hover:text-shop-orange"
        >
          Browse products
        </Link>
      </div>
      {error ? (
        <p role="status" className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
          {error}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              onAddToCart={addToCart}
              onToggleWishlist={toggleWishlist}
              isWishlisted={isWishlisted(product._id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
