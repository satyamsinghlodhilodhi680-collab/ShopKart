import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Headphones,
  House,
  Laptop,
  PackageCheck,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import api from "../../api/axios";
import ProductCard, { ProductCardSkeleton } from "../../components/ProductCard.jsx";
import ProductSearchBox from "../../components/ProductSearchBox.jsx";
import RecentlyViewedProducts from "../../components/RecentlyViewedProducts.jsx";
import { useCart } from "../../hooks/useCart.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useWishlist } from "../../hooks/useWishlist.js";

const categoryStyles = {
  electronics: { icon: Laptop, tone: "bg-sky-50 text-sky-700" },
  fashion: { icon: Shirt, tone: "bg-rose-50 text-rose-700" },
  "home & living": { icon: House, tone: "bg-amber-50 text-amber-700" },
  beauty: { icon: Sparkles, tone: "bg-violet-50 text-violet-700" },
  sports: { icon: Dumbbell, tone: "bg-emerald-50 text-emerald-700" },
  accessories: { icon: Headphones, tone: "bg-orange-50 text-orange-700" },
};

function ProductGridSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { error: wishlistError, isWishlisted, toggleWishlist } = useWishlist();
  const [search, setSearch] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [popularProducts, setPopularProducts] = useState([]);
  const [recommendationNote, setRecommendationNote] = useState("");
  const [popularityAvailable, setPopularityAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/products/all", {
        params: { limit: 4, sort: "newest", inStock: "true" },
      }),
      api.get("/products/all", {
        params: { limit: 4, sort: "popular", inStock: "true" },
      }),
      api.get("/products/categories"),
    ])
      .then(([featuredResponse, popularResponse, categoriesResponse]) => {
        if (
          !featuredResponse.data.success ||
          !popularResponse.data.success ||
          !categoriesResponse.data.success
        ) {
          throw new Error("Unable to load ShopKart catalog.");
        }
        if (!active) return;
        setFeaturedProducts(featuredResponse.data.products || []);
        setPopularProducts(popularResponse.data.products || []);
        setPopularityAvailable(popularResponse.data.popularityAvailable !== false);
        setRecommendationNote(popularResponse.data.recommendationNote || "");
        setCategories(categoriesResponse.data.categories || []);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Catalog data could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const heroSlides = featuredProducts.length ? featuredProducts : popularProducts;
  const heroProduct =
    heroSlides[heroIndex % Math.max(heroSlides.length, 1)];
  const heroImage = heroProduct?.image;

  function submitSearch(event) {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
  }

  return (
    <div className="overflow-hidden">
      <section data-gsap-hero className="relative isolate bg-shop-navy text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-36 -top-40 h-[30rem] w-[30rem] rounded-full border border-white/10" />
          <div className="absolute -right-12 -top-16 h-[22rem] w-[22rem] rounded-full border border-white/10" />
          <div className="absolute bottom-0 left-0 h-48 w-48 rounded-full bg-shop-orange/10 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-[1440px] items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 md:grid-cols-[1.05fr_0.95fr] md:gap-8 lg:px-8 lg:py-16">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-200">
              <span className="h-1.5 w-1.5 rounded-full bg-shop-orange" />
              The ShopKart marketplace
            </p>
            <h1 data-gsap-hero-item className="mt-6 max-w-xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Find good things.
              <span className="mt-2 block text-shop-orange">Make them yours.</span>
            </h1>
            <p data-gsap-hero-item className="mt-5 max-w-lg text-base leading-7 text-slate-300 sm:text-lg">
              Explore the live ShopKart catalog, compare your options, and find products that fit your everyday.
            </p>
            <div data-gsap-hero-item className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-shop-orange px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Explore products <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/seller/register"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Sell on ShopKart <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div data-gsap-hero-item className="mt-10 max-w-xl">
              <ProductSearchBox
                value={search}
                onChange={setSearch}
                onSubmit={submitSearch}
                onSelect={(product) => navigate(`/products/${product._id}`)}
                placeholder="What are you looking for?"
                className="w-full"
              />
            </div>
          </div>

          <div data-gsap-hero-image className="relative mx-auto w-full max-w-[34rem]">
            <div className="absolute inset-8 rounded-[2rem] bg-shop-orange/20 blur-3xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-white/5 p-3 shadow-2xl backdrop-blur-sm">
              <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-slate-100 to-slate-300">
                {heroSlides.length > 1 && (
                  <div
                    className="absolute inset-x-4 top-4 z-10 flex items-center justify-between"
                    role="group"
                    aria-label="Featured product slider controls"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setHeroIndex(
                          (current) =>
                            (current + heroSlides.length - 1) % heroSlides.length
                        )
                      }
                      aria-label="Show previous featured product"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white/95 text-shop-navy shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shop-orange"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <span
                      aria-live="polite"
                      className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-shop-navy shadow-sm"
                    >
                      Live catalog · {heroIndex % heroSlides.length + 1} of{" "}
                      {heroSlides.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroIndex(
                          (current) => (current + 1) % heroSlides.length
                        )
                      }
                      aria-label="Show next featured product"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white/95 text-shop-navy shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shop-orange"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                )}
                {heroImage ? (
                  <img
                    key={heroProduct?._id || heroImage}
                    src={heroImage}
                    alt={heroProduct?.name || "Featured ShopKart product"}
                    fetchPriority="high"
                    className="h-full w-full object-contain p-8 sm:p-12"
                  />
                ) : (
                  <ShoppingBag className="h-24 w-24 text-shop-navy/25 sm:h-32 sm:w-32" strokeWidth={1.2} />
                )}
                {heroProduct && (
                  <Link
                    to={`/products/${heroProduct._id}`}
                    className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-4 rounded-2xl border border-white/70 bg-white/95 p-4 text-shop-navy shadow-lg backdrop-blur"
                  >
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-shop-orange">
                        From the live catalog
                      </span>
                      <span className="mt-1 block truncate text-sm font-bold">{heroProduct.name}</span>
                    </span>
                    <span className="shrink-0 text-sm font-extrabold">
                      ₹{Number(heroProduct.price || 0).toLocaleString("en-IN")}
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section data-gsap-reveal className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8" aria-labelledby="categories-heading">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">Browse the catalog</p>
            <h2 id="categories-heading" className="mt-2 text-2xl font-extrabold tracking-tight text-shop-navy sm:text-3xl">
              Shop by category
            </h2>
          </div>
          <Link to="/products" className="inline-flex items-center gap-1 text-sm font-bold text-shop-navy transition hover:text-shop-orange">
            All products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {categories.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {categories.map((category) => {
              const style = categoryStyles[category.toLowerCase()] || {
                icon: ShoppingBag,
                tone: "bg-slate-100 text-shop-navy",
              };
              const Icon = style.icon;
              return (
                <Link
                  key={category}
                  to={`/products?category=${encodeURIComponent(category)}`}
                  data-gsap-item
                  className="group rounded-2xl border border-shop-line bg-white p-4 text-center transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg sm:p-5"
                >
                  <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${style.tone} transition group-hover:scale-105`}>
                    <Icon className="h-7 w-7" strokeWidth={1.8} />
                  </span>
                  <span className="mt-3 block text-sm font-bold text-shop-ink">{category}</span>
                  <span className="mt-1 block text-xs text-slate-500">Explore category</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-shop-line bg-white p-8 text-center text-sm text-slate-500">
            {loading ? "Loading live categories..." : error || "Categories will appear as products are listed."}
          </p>
        )}
      </section>

      <section data-gsap-reveal className="border-y border-shop-line bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">New in the catalog</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-shop-navy sm:text-3xl">
                Fresh finds
              </h2>
            </div>
            <Link to="/products?sort=newest" className="inline-flex items-center gap-1 text-sm font-bold text-shop-navy transition hover:text-shop-orange">
              Browse everything <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {error ? (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error}</p>
          ) : loading ? (
            <ProductGridSkeleton />
          ) : featuredProducts.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  onAddToCart={addToCart}
                  onToggleWishlist={toggleWishlist}
                  isWishlisted={isWishlisted(product._id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-shop-line bg-shop-canvas px-6 py-12 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-semibold text-shop-ink">No active products yet</p>
              <p className="mt-1 text-sm text-slate-500">New listings will appear here when available.</p>
            </div>
          )}
        </div>
      </section>

      {!loading && popularProducts.length > 0 && (
        <section data-gsap-reveal className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8" aria-labelledby="popular-heading">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">{popularityAvailable ? "Based on ShopKart order data" : "Live catalog picks"}</p>
              <h2 id="popular-heading" className="mt-2 text-2xl font-extrabold tracking-tight text-shop-navy sm:text-3xl">
                {popularityAvailable ? "Trending products" : "Recommended for browsing"}
              </h2>
              {recommendationNote && <p className="mt-2 max-w-xl text-sm text-slate-500">{recommendationNote}</p>}
            </div>
            <Link to="/products?sort=popular" className="inline-flex items-center gap-1 text-sm font-bold text-shop-navy transition hover:text-shop-orange">
              Shop best sellers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onAddToCart={addToCart}
                onToggleWishlist={toggleWishlist}
                isWishlisted={isWishlisted(product._id)}
              />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewedProducts />

      <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-6 lg:px-8">
        <div data-gsap-reveal className="overflow-hidden rounded-[2rem] bg-[#edf1f5]">
          <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[1fr_auto] md:items-center lg:p-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">Made for everyday discovery</p>
              <h2 className="mt-3 max-w-2xl text-2xl font-extrabold tracking-tight text-shop-navy sm:text-3xl">
                A simpler way to find what you need.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Search live listings, compare product details and keep your cart and wishlist close at hand.
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-shop-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-[#203d5d]"
            >
              Start exploring <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {user?.role === "customer" && wishlistError && (
        <p role="alert" className="mx-auto mb-8 max-w-4xl rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
          {wishlistError}
        </p>
      )}

      <section className="border-y border-shop-line bg-white" aria-label="ShopKart benefits">
        <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-9 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-shop-navy"><PackageCheck className="h-5 w-5" /></span>
            <div><h3 className="font-bold text-shop-navy">Live product catalog</h3><p className="mt-1 text-sm text-slate-500">Browse current listings from the ShopKart marketplace.</p></div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-shop-navy"><ShieldCheck className="h-5 w-5" /></span>
            <div><h3 className="font-bold text-shop-navy">Protected checkout</h3><p className="mt-1 text-sm text-slate-500">Order and payment actions use the existing secure checkout flow.</p></div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-shop-navy"><BadgeCheck className="h-5 w-5" /></span>
            <div><h3 className="font-bold text-shop-navy">Verified review context</h3><p className="mt-1 text-sm text-slate-500">Published product ratings come from eligible customer reviews.</p></div>
          </div>
        </div>
      </section>
    </div>
  );
}
