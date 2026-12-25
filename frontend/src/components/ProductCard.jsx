import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Heart,
  ShoppingBag,
  Star,
  Volume2,
  GitCompare,
} from "lucide-react";

export function ProductCardSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-2xl border border-shop-line bg-white"
    >
      <div className="aspect-[4/3] bg-slate-100" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-20 rounded bg-slate-200" />
        <div className="h-5 w-full rounded bg-slate-200" />
        <div className="h-4 w-2/3 rounded bg-slate-200" />
        <div className="mt-4 h-10 rounded-xl bg-slate-200" />
      </div>
    </article>
  );
}

export default function ProductCard({
  product,
  onAddToCart,
  onToggleWishlist,
  isWishlisted = false,
  onToggleCompare,
  isCompared = false,
  onSpeakProduct,
}) {
  const cardRef = useRef(null);
  const [imageFailed, setImageFailed] = useState(false);

  const productId = product?._id || product?.id;
  const name = product?.name || product?.title || "Untitled product";
  const price = Number(product?.price || 0);
  const originalPrice = Number(product?.originalPrice ?? product?.compareAtPrice);
  const hasOriginalPrice =
    Number.isFinite(originalPrice) && originalPrice > price && price >= 0;
  const discount = hasOriginalPrice
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 0;
  const image = product?.image || product?.images?.[0] || "";
  const category = product?.category?.name || product?.category || "General";
  const rating = Number(product?.averageRating || 0);
  const reviewCount = Number(product?.numReviews || 0);
  const stock = Number(product?.stock || 0);
  const inStock = stock > 0;

  const { contextSafe } = useGSAP({ scope: cardRef });

  const handlePointerEnter = (event) => {
    const card = event.currentTarget;
    contextSafe(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.to(card, { y: -4, duration: 0.2, ease: "power2.out", overwrite: "auto" });
    })();
  };
  const handlePointerLeave = (event) => {
    const card = event.currentTarget;
    contextSafe(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(card, { y: 0 });
        return;
      }
      gsap.to(card, { y: 0, duration: 0.24, ease: "power2.out", overwrite: "auto" });
    })();
  };

  if (!product) return null;

  return (
    <article
      ref={cardRef}
      data-gsap-item
      onMouseEnter={handlePointerEnter}
      onMouseLeave={handlePointerLeave}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-shop-line bg-white shadow-[0_6px_24px_rgba(20,40,63,0.04)] transition-shadow duration-300 hover:border-slate-300 hover:shadow-[0_18px_40px_rgba(20,40,63,0.12)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#f7f8fa]">
        <Link
          to={`/products/${productId}`}
          aria-label={`View ${name}`}
          className="flex h-full items-center justify-center p-5 sm:p-7"
        >
          {image && !imageFailed ? (
            <img
              src={image}
              alt={name}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <ShoppingBag className="h-14 w-14 text-slate-300" strokeWidth={1.4} />
          )}
        </Link>

        <span className="absolute left-3 top-3 max-w-[65%] truncate rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-shop-navy shadow-sm">
          {category}
        </span>
        {discount > 0 && (
          <span className="absolute bottom-3 left-3 rounded-full bg-shop-orange px-2.5 py-1 text-xs font-bold text-white">
            {discount}% off
          </span>
        )}
        {!inStock && (
          <span className="absolute bottom-3 left-3 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white">
            Out of stock
          </span>
        )}

        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(product)}
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={isWishlisted}
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/95 text-slate-600 shadow-sm transition hover:scale-105 hover:text-rose-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shop-orange"
          >
            <Heart className={`h-5 w-5 ${isWishlisted ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex min-h-5 items-center gap-1.5">
          <Star className={`h-4 w-4 ${reviewCount ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} aria-hidden="true" />
          {reviewCount ? (
            <span className="text-xs font-semibold text-slate-700">
              {rating.toFixed(1)} <span className="font-normal text-slate-500">({reviewCount})</span>
            </span>
          ) : (
            <span className="text-xs text-slate-500">No reviews yet</span>
          )}
          {product.brand && (
            <span className="ml-auto max-w-[45%] truncate text-xs text-slate-500">
              {product.brand}
            </span>
          )}
        </div>

        <h3 className="mt-2 line-clamp-2 min-h-12 text-[15px] font-bold leading-6 text-shop-ink">
          <Link to={`/products/${productId}`} className="transition hover:text-shop-orange">
            {name}
          </Link>
        </h3>

        {onSpeakProduct && (
          <button
            type="button"
            onClick={() => onSpeakProduct(product)}
            className="mt-2 inline-flex w-fit items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-shop-navy"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Read details
          </button>
        )}

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-xl font-extrabold tracking-tight text-shop-navy">
              ₹{price.toLocaleString("en-IN")}
            </span>
            {hasOriginalPrice && (
              <span className="text-sm text-slate-400 line-through">
                ₹{originalPrice.toLocaleString("en-IN")}
              </span>
            )}
          </div>
          <p className={`mt-1 text-xs font-semibold ${inStock ? stock <= 3 ? "text-amber-700" : "text-emerald-700" : "text-slate-500"}`}>
            {inStock ? stock <= 3 ? `Only ${stock} left` : "In stock" : "Currently unavailable"}
          </p>

          <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
            {onAddToCart ? (
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                disabled={!inStock}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-shop-navy px-3 py-2.5 text-sm font-bold text-white transition hover:bg-[#203d5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shop-orange disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <ShoppingBag className="h-4 w-4" />
                {inStock ? "Add to cart" : "Unavailable"}
              </button>
            ) : (
              <Link
                to={`/products/${productId}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-shop-navy px-3 py-2.5 text-sm font-bold text-white transition hover:bg-[#203d5d]"
              >
                View product
              </Link>
            )}
            {onToggleCompare && (
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-shop-line px-2.5 text-xs font-semibold text-slate-600 transition hover:border-shop-navy hover:text-shop-navy">
                <input
                  type="checkbox"
                  checked={isCompared}
                  onChange={() => onToggleCompare(product)}
                  aria-label={`${isCompared ? "Remove" : "Add"} ${name} ${isCompared ? "from" : "to"} comparison`}
                  className="accent-shop-orange"
                />
                <GitCompare className="h-4 w-4" />
              </label>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
