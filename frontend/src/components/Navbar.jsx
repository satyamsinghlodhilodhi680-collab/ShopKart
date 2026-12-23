import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  Heart,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist.js";
import ProductSearchBox from "./ProductSearchBox.jsx";
import api from "../api/axios";
import { useShoppingAction } from "../hooks/useShoppingAction.js";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: checkingAuth, logout } = useAuth();
  const { totalItems } = useCart();
  const { products: wishlistProducts } = useWishlist();
  const { requireCustomer } = useShoppingAction();
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/products/categories")
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Categories are temporarily unavailable.");
        }
        if (!active) return;
        setCategories(response.data.categories || []);
        setCategoryError("");
      })
      .catch((error) => {
        if (active) {
          setCategories([]);
          setCategoryError(
            error.response?.data?.message || "Categories are temporarily unavailable."
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function submitSearch(event) {
    event.preventDefault();
    const query = search.trim();
    setMobileSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
  }

  function selectProduct(product) {
    setMobileSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(`/products/${product._id}`);
  }

  async function handleLogout() {
    setLogoutError("");
    setLogoutLoading(true);
    try {
      await logout();
      setMobileMenuOpen(false);
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error.response?.data?.message || "Logout failed. Please try again.");
    } finally {
      setLogoutLoading(false);
    }
  }

  const categoryLinkClass = (isActive) =>
    `whitespace-nowrap border-b-2 px-1 py-3 text-sm font-semibold transition-colors ${
      isActive
        ? "border-shop-orange text-shop-navy"
        : "border-transparent text-slate-600 hover:border-shop-orange/50 hover:text-shop-navy"
    }`;
  const selectedCategory = new URLSearchParams(location.search).get("category");
  const customer = user?.role === "customer";
  const seller =
    user?.role === "seller" && user?.sellerApplicationStatus === "approved";
  const admin = user?.role === "admin";

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <div className="bg-shop-navy text-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium sm:text-sm">
          <span className="text-shop-orange" aria-hidden="true">●</span>
          Discover products from ShopKart sellers — search the live catalog.
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-shop-line bg-white/95 shadow-[0_6px_24px_rgba(20,40,63,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:gap-6 lg:px-8">
          <Link
            to="/"
            aria-label="ShopKart home"
            className="group flex shrink-0 items-center gap-2.5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-shop-navy text-shop-orange shadow-sm transition group-hover:-rotate-3">
              <ShoppingBag className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <span className="text-xl font-black tracking-tight text-shop-navy sm:text-2xl">
              shopkart<span className="text-shop-orange">.</span>
            </span>
          </Link>

          <div
            className={`order-4 w-full md:order-none md:block md:min-w-0 md:flex-1 ${
              mobileSearchOpen ? "block" : "hidden"
            }`}
          >
            <ProductSearchBox
              value={search}
              onChange={setSearch}
              onSubmit={submitSearch}
              onSelect={selectProduct}
              onClear={() => setSearch("")}
              placeholder="Search products, brands and categories"
              className="w-full"
            />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((open) => !open)}
              aria-label={mobileSearchOpen ? "Close search" : "Open search"}
              aria-expanded={mobileSearchOpen}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-shop-navy transition hover:bg-slate-100 md:hidden"
            >
              {mobileSearchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => user?.role === "customer" ? navigate("/wishlist") : requireCustomer("view your wishlist")}
              aria-label={`Wishlist${user?.role === "customer" && wishlistProducts.length ? `, ${wishlistProducts.length} items` : ""}`}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-shop-navy transition hover:bg-slate-100"
            >
              <Heart className="h-5 w-5" />
              {user?.role === "customer" && wishlistProducts.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-shop-orange px-1 text-[10px] font-bold text-white">
                  {wishlistProducts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => user?.role === "customer" ? navigate("/cart") : requireCustomer("view your cart")}
              aria-label={`Shopping cart${totalItems ? `, ${totalItems} items` : ""}`}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-shop-navy transition hover:bg-slate-100"
            >
              <ShoppingBag className="h-5 w-5" />
              {totalItems > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-shop-orange px-1 text-[10px] font-bold text-white">
                  {totalItems}
                </span>
              )}
            </button>

            {!checkingAuth && (
              user ? (
                <>
                  <details className="relative hidden lg:block">
                    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-shop-navy transition hover:bg-slate-100">
                      <UserRound className="h-4 w-4" />
                      <span className="max-w-28 truncate">{user.name || "Account"}</span>
                      <ChevronDown className="h-4 w-4" />
                    </summary>
                    <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-56 rounded-2xl border border-shop-line bg-white p-2 shadow-xl">
                      {customer && <>
                        <Link to="/profile" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><UserRound className="h-4 w-4" /> Profile</Link>
                        <Link to="/orders" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ShoppingBag className="h-4 w-4" /> My orders</Link>
                        <Link to="/wishlist" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Heart className="h-4 w-4" /> Wishlist</Link>
                        <Link to="/cart" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ShoppingBag className="h-4 w-4" /> Cart</Link>
                      </>}
                      {seller && <Link to="/seller/dashboard" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><LayoutDashboard className="h-4 w-4" /> Seller dashboard</Link>}
                      {admin && <Link to="/admin/dashboard" className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><LayoutDashboard className="h-4 w-4" /> Admin dashboard</Link>}
                      <button type="button" onClick={handleLogout} disabled={logoutLoading} className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-xl border-t border-shop-line px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"><LogOut className="h-4 w-4" /> {logoutLoading ? "Signing out" : "Sign out"}</button>
                    </div>
                  </details>
                </>
              ) : (
                <div className="hidden items-center gap-2 lg:flex">
                  <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-shop-navy hover:bg-slate-100">
                    Sign in
                  </Link>
                  <Link to="/register" className="rounded-xl bg-shop-orange px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-600">
                    Create account
                  </Link>
                </div>
              )
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-shop-navy transition hover:bg-slate-100 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <nav aria-label="Shop categories" className="hidden border-t border-slate-100 lg:block">
          <div className="mx-auto flex max-w-[1440px] items-center gap-7 overflow-x-auto px-8">
            <Link
              to="/"
              className={categoryLinkClass(location.pathname === "/")}
            >
              Home
            </Link>
            <Link
              to="/products"
              className={categoryLinkClass(location.pathname === "/products" && !selectedCategory)}
            >
              Shop all
            </Link>
            {categories.length > 0 && <span className="shrink-0 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">Categories</span>}
            {categories.slice(0, 7).map((category) => (
              <Link
                key={category}
                to={`/products?category=${encodeURIComponent(category)}`}
                className={categoryLinkClass(selectedCategory === category)}
              >
                {category}
              </Link>
            ))}
            {categoryError && <span role="alert" className="shrink-0 py-3 text-xs text-rose-700">{categoryError}</span>}
            {!seller && !admin && <Link to="/seller/register" className="ml-auto inline-flex shrink-0 items-center gap-1 py-3 text-sm font-semibold text-shop-orange transition hover:text-orange-700">
              Sell on ShopKart <ArrowRight className="h-4 w-4" />
            </Link>}
          </div>
        </nav>

        {mobileMenuOpen && (
          <nav aria-label="Mobile navigation" className="border-t border-shop-line bg-white px-4 py-4 shadow-lg lg:hidden">
            <div className="grid gap-1">
              <Link to="/" onClick={closeMobileMenu} className="rounded-lg px-3 py-3 font-semibold text-shop-navy hover:bg-slate-50">
                Home
              </Link>
              <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-3 font-semibold text-shop-navy hover:bg-slate-50">
                Shop all products
              </Link>
              {categories.length > 0 && <p className="px-3 pt-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Categories</p>}
              {categoryError && <p role="alert" className="px-3 py-2 text-sm text-rose-700">{categoryError}</p>}
              {categories.slice(0, 8).map((category) => (
                <Link
                  key={category}
                  to={`/products?category=${encodeURIComponent(category)}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  {category}
                </Link>
              ))}
              {customer ? (
                <>
                  <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">My orders</Link>
                  <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">My profile</Link>
                  <Link to="/wishlist" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">Wishlist</Link>
                  <Link to="/cart" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">Cart</Link>
                </>
              ) : seller ? (
                <>
                  <Link to="/seller/dashboard" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Seller dashboard</Link>
                  <Link to="/seller/products" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">My products</Link>
                  <Link to="/seller/orders" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">Seller orders</Link>
                </>
              ) : admin ? (
                <>
                  <Link to="/admin/dashboard" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Admin dashboard</Link>
                  <Link to="/admin/products" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">Manage products</Link>
                  <Link to="/admin/orders" onClick={closeMobileMenu} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">Manage orders</Link>
                </>
              ) : !checkingAuth ? (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-shop-line pt-3">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-shop-line px-3 py-3 text-center text-sm font-semibold text-shop-navy">Sign in</Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="rounded-xl bg-shop-orange px-3 py-3 text-center text-sm font-bold text-white">Create account</Link>
                </div>
              ) : null}
              {user && (
                <button type="button" onClick={handleLogout} disabled={logoutLoading} className="mt-2 flex items-center gap-2 rounded-lg border border-shop-line px-3 py-3 text-left text-sm font-semibold text-shop-navy disabled:opacity-60">
                  <LogOut className="h-4 w-4" /> {logoutLoading ? "Signing out..." : "Sign out"}
                </button>
              )}
              {!seller && !admin && <Link to="/seller/register" onClick={() => setMobileMenuOpen(false)} className="mt-2 rounded-lg bg-shop-navy px-3 py-3 text-sm font-semibold text-white">
                Apply to sell
              </Link>}
            </div>
          </nav>
        )}

        {logoutError && (
          <p role="alert" className="mx-auto max-w-[1440px] px-4 pb-3 text-sm text-red-700 sm:px-6 lg:px-8">
            {logoutError}
          </p>
        )}
      </header>
    </>
  );
}
