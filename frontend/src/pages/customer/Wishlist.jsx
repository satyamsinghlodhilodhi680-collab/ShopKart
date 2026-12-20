import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useCart } from "../../hooks/useCart.js";
import { useWishlist } from "../../hooks/useWishlist.js";

export default function Wishlist() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const {
    products,
    loading,
    error,
    refreshWishlist,
    toggleWishlist,
    isWishlisted,
  } = useWishlist();

  return (
    <main className="mx-auto min-h-screen max-w-7xl bg-shop-canvas px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
          Saved for later
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">My Wishlist</h1>
      </div>

      {user?.role !== "customer" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          Wishlists are available for customer accounts.
        </div>
      ) : loading ? (
        <p className="rounded-2xl bg-white py-12 text-center text-slate-500">
          Loading your wishlist...
        </p>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => refreshWishlist()}
            className="mt-4 rounded-lg bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
          >
            Try again
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-shop-line bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-bold text-slate-900">Your wishlist is empty</h2>
          <p className="mt-2 text-slate-500">Save products here to find them later.</p>
          <Link
            to="/products"
            className="mt-5 inline-flex rounded-lg bg-shop-navy px-4 py-2 font-semibold text-white hover:bg-[#203d5d]"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
        </>
      )}
    </main>
  );
}
