import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  ImageOff,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import api from "../../api/axios";

const PAGE_SIZE = 12;

export default function MyProducts() {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.success || "");
  const [deletingId, setDeletingId] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const loadProducts = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const response = await api.get("/products/my-products");
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to load your products.");
      }
      setProducts(response.data.products || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load your products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadProducts);
  }, [loadProducts]);

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category).filter(Boolean))].sort(),
    [products]
  );
  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        !normalizedSearch ||
        [product.name, product.description, product.category]
          .some((value) => String(value || "").toLocaleLowerCase().includes(normalizedSearch));
      const matchesCategory = !category || product.category === category;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "in-stock" && Number(product.stock) > 0) ||
        (stockFilter === "out-of-stock" && Number(product.stock) <= 0);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && product.isActive) ||
        (statusFilter === "inactive" && !product.isActive);
      return matchesSearch && matchesCategory && matchesStock && matchesStatus;
    });
  }, [products, search, category, stockFilter, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      `Delete "${product.name}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(product._id);
    try {
      await api.delete(`/products/${product._id}`);
      setSuccess(`${product.name} was deleted.`);
      await loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "The product could not be deleted."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <main className="min-h-screen bg-shop-canvas p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
              Seller catalog
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              My Products
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Search, review and manage listings for your store.
            </p>
          </div>
          <Link
            to="/seller/products/add"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-shop-navy px-5 py-3 font-bold text-white shadow-sm transition hover:bg-[#203d5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shop-orange"
          >
            <Plus className="h-5 w-5" />
            Add New Product
          </Link>
        </div>

        {success && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800"
          >
            {success}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={loadProducts}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        <section
          aria-label="Filter products"
          className="mb-5 grid gap-3 rounded-2xl border border-shop-line bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <span className="sr-only">Search products</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              className="min-h-11 w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            <span className="sr-only">Filter by category</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            <span className="sr-only">Filter by stock</span>
            <select
              value={stockFilter}
              onChange={(event) => {
                setStockFilter(event.target.value);
                setPage(1);
              }}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">All stock</option>
              <option value="in-stock">In stock</option>
              <option value="out-of-stock">Out of stock</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            <span className="sr-only">Filter by status</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </section>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 rounded-2xl bg-white text-slate-600">
            <LoaderCircle className="h-6 w-6 animate-spin" />
            Loading your products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Package className="mx-auto h-12 w-12 text-slate-400" />
            <h2 className="mt-4 text-lg font-bold text-slate-900">
              {products.length === 0 ? "No products yet" : "No matching products"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {products.length === 0
                ? "Add your first listing to start managing your store catalog."
                : "Try changing the search text or filters."}
            </p>
            {products.length === 0 && (
              <Link
                to="/seller/products/add"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-shop-navy px-4 py-2.5 font-semibold text-white hover:bg-[#203d5d]"
              >
                <Plus className="h-4 w-4" />
                Add New Product
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleProducts.map((product) => (
              <article
                key={product._id}
                data-gsap-item
                className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm"
              >
                <div className="relative flex h-48 items-center justify-center bg-slate-100">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-contain p-3"
                    />
                  ) : (
                    <ImageOff className="h-10 w-10 text-slate-400" />
                  )}
                  <span
                    className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${
                      product.isActive
                        ? "bg-green-100 text-green-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {product.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-shop-orange">
                        {product.category || "Uncategorized"}
                      </p>
                      <h2 className="mt-1 break-words text-lg font-bold text-slate-900">
                        {product.name}
                      </h2>
                    </div>
                    <p className="shrink-0 font-extrabold text-slate-900">
                      ₹{Number(product.price).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    Stock: <strong className="text-slate-900">{product.stock}</strong>
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link
                      to={`/seller/products/edit/${product._id}`}
                      aria-label={`Edit ${product.name}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-shop-line px-3 py-2 text-sm font-bold text-shop-navy hover:bg-shop-canvas"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      disabled={deletingId === product._id}
                      aria-label={`Delete ${product.name}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {deletingId === product._id ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      {deletingId === product._id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && filteredProducts.length > PAGE_SIZE && (
          <nav
            aria-label="Product pages"
            className="mt-6 flex items-center justify-center gap-4"
          >
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {currentPage} of {pageCount} · {filteredProducts.length} products
            </span>
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
