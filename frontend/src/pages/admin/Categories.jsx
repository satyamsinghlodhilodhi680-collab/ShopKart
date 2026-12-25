import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, Tags } from "lucide-react";
import api from "../../api/axios";

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/products/categories");
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to load categories.");
      }
      setCategories(response.data.categories || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load categories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadCategories);
  }, [loadCategories]);

  return (
    <main className="min-h-screen bg-shop-canvas p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">Marketplace management</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">Product categories</h1>
            <p className="mt-2 text-sm text-slate-600">Categories currently represented by live product listings.</p>
          </div>
          <button
            type="button"
            onClick={loadCategories}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-shop-line bg-white px-4 py-2 text-sm font-semibold text-shop-navy disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </header>

        <section className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center justify-between gap-4 border-b border-shop-line pb-5">
            <div>
              <h2 className="text-lg font-bold text-shop-navy">Live catalog categories</h2>
              <p className="mt-1 text-sm text-slate-500">{categories.length} categories</p>
            </div>
            <Tags className="h-6 w-6 text-shop-orange" />
          </div>

          {error ? (
            <div role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
              <p>{error}</p>
              <button type="button" onClick={loadCategories} className="mt-3 font-semibold underline">Try again</button>
            </div>
          ) : loading ? (
            <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-slate-600">
              <LoaderCircle className="h-5 w-5 animate-spin" /> Loading categories...
            </div>
          ) : categories.length ? (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <li data-gsap-item key={category} className="flex items-center gap-3 rounded-xl border border-shop-line p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-shop-orange">
                    <Tags className="h-5 w-5" />
                  </span>
                  <span className="font-semibold text-shop-navy">{category}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">Categories appear here when products are listed.</p>
          )}
        </section>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          This project exposes categories from product records but does not provide a category editing API. Category creation and changes are therefore not available here.
        </p>
      </div>
    </main>
  );
}
