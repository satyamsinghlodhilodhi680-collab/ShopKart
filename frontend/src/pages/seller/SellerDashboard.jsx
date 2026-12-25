import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  LoaderCircle,
  Package,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import api from "../../api/axios";
import AnimatedStat from "../../components/AnimatedStat.jsx";
import SalesChart from "../../components/SalesChart.jsx";
import { getDefaultDateRange } from "../../utils/dateRange.js";
import { downloadSalesCsv } from "../../utils/downloadSalesCsv.js";

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function SellerDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [dateRange, setDateRange] = useState(getDefaultDateRange);
  const [dateDraft, setDateDraft] = useState(dateRange);
  const [rangeError, setRangeError] = useState("");
  const [insights, setInsights] = useState([]);
  const [pricingSuggestions, setPricingSuggestions] = useState([]);
  const [descriptionSuggestions, setDescriptionSuggestions] = useState({});
  const [loading, setLoading] = useState(true);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [descriptionLoadingId, setDescriptionLoadingId] = useState("");
  const [error, setError] = useState("");
  const [insightsError, setInsightsError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const response = await api.get("/seller/copilot", {
        params: dateRange,
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to load seller analytics.");
      }
      setAnalytics(response.data.analytics);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load seller analytics."
      );
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    Promise.resolve().then(loadAnalytics);
  }, [loadAnalytics]);

  async function generateInsights() {
    setInsightsError("");
    setInsightsLoading(true);
    try {
      const response = await api.post("/seller/copilot/insights");
      setInsights(response.data.insights || []);
      setPricingSuggestions(response.data.pricingSuggestions || []);
    } catch (err) {
      setInsightsError(
        err.response?.data?.message ||
          "AI insights could not be generated. Check backend Gemini configuration."
      );
    } finally {
      setInsightsLoading(false);
    }
  }

  async function suggestDescription(productId) {
    setInsightsError("");
    setDescriptionLoadingId(productId);
    try {
      const response = await api.post(
        `/seller/copilot/products/${productId}/description`
      );
      setDescriptionSuggestions((current) => ({
        ...current,
        [productId]: response.data.suggestion,
      }));
    } catch (err) {
      setInsightsError(
        err.response?.data?.message ||
          "Description suggestion could not be generated."
      );
    } finally {
      setDescriptionLoadingId("");
    }
  }

  function applyDateRange(event) {
    event.preventDefault();
    if (!dateDraft.from || !dateDraft.to || dateDraft.from > dateDraft.to) {
      setRangeError("Choose a valid start and end date.");
      return;
    }
    setRangeError("");
    setDateRange({ ...dateDraft });
  }

  if (loading) {
    return (
      <main className="flex min-h-64 items-center justify-center gap-3 text-slate-600">
        <LoaderCircle className="h-6 w-6 animate-spin" />
        Loading your seller data...
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
          {error}
          <button
            type="button"
            onClick={loadAnalytics}
            className="ml-4 inline-flex items-center gap-2 font-semibold underline"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </main>
    );
  }

  const selectedRange = analytics.selectedRange;

  return (
    <main className="min-h-screen bg-shop-canvas p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
              Seller workspace
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Business Copilot
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Seller-scoped inventory and order summaries from your ShopKart records.
              AI suggestions require the backend Gemini integration and never update listings automatically.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/seller/products/add"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-shop-navy px-4 py-2.5 font-bold text-white hover:bg-[#203d5d]"
              >
                <Plus className="h-4 w-4" />
                Add New Product
              </Link>
              <Link
                to="/seller/products"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Package className="h-4 w-4" />
                Manage Products
              </Link>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDateRange((current) => ({ ...current }))}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Sales summary">
          {[
            [
              analytics.cappedProductInventory
                ? `Products · ${analytics.products.length} analyzed`
                : "Products",
              analytics.totalProducts,
            ],
            ["Orders · selected range", selectedRange?.orders ?? 0],
            ["Ordered units · selected range", selectedRange?.orderedUnits ?? 0],
            ["Eligible order value · selected range", formatCurrency(selectedRange?.placedOrderValue)],
          ].map(([label, value]) => (
            <article data-gsap-item key={label} className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <AnimatedStat
                className="mt-2 text-2xl font-extrabold text-slate-900"
                value={value}
              />
            </article>
          ))}
        </section>
        <p className="mt-3 text-xs text-slate-500">
          Reports use UTC calendar days. COD orders and paid online orders are counted; unpaid/failed online orders and cancelled lines are excluded. Order value is not settlement or profit.
          {analytics.cappedProductInventory ? " Product analysis is capped at the 200 most recently created listings." : ""}
          {" Product performance and AI trends use complete rolling order aggregates."}
        </p>

        <section className="mt-7 rounded-2xl border border-shop-line bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sales report</h2>
              <p className="mt-1 text-sm text-slate-600">
                Filter seller-owned order lines and export complete aggregated daily totals as CSV. Product analysis is limited to the 200 most recently created listings when the seller has more.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadSalesCsv(
                  selectedRange?.dailySales || [],
                  `shopkart-seller-sales-${dateRange.from}-to-${dateRange.to}.csv`
                )
              }
              disabled={!selectedRange?.dailySales?.length}
              className="rounded-lg border border-shop-line px-4 py-2 text-sm font-semibold text-shop-navy disabled:cursor-not-allowed disabled:opacity-50"
            >
              Download CSV
            </button>
          </div>
          <form
            onSubmit={applyDateRange}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <label className="text-sm font-semibold text-slate-700">
              From (UTC)
              <input
                type="date"
                required
                max={dateDraft.to}
                value={dateDraft.from}
                onChange={(event) =>
                  setDateDraft((current) => ({
                    ...current,
                    from: event.target.value,
                  }))
                }
                className="mt-1 block rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              To (UTC)
              <input
                type="date"
                required
                min={dateDraft.from}
                value={dateDraft.to}
                onChange={(event) =>
                  setDateDraft((current) => ({
                    ...current,
                    to: event.target.value,
                  }))
                }
                className="mt-1 block rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-shop-navy px-4 py-2 text-sm font-semibold text-white"
            >
              Apply range
            </button>
          </form>
          {rangeError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {rangeError}
            </p>
          )}
          <div className="mt-5">
            <SalesChart dailySales={selectedRange?.dailySales} />
          </div>
        </section>

        <section className="mt-7 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-amber-950">
              <AlertTriangle className="h-5 w-5" />
              Inventory alerts
            </h2>
            <p className="mt-1 text-sm text-amber-900">
              Active products at or below {analytics.lowStockThreshold} units.
            </p>
            {analytics.lowStockProducts.length === 0 ? (
              <p className="mt-4 text-sm text-slate-700">No active products currently meet this threshold.</p>
            ) : (
              <ul className="mt-4 divide-y divide-amber-200">
                {analytics.lowStockProducts.map((product) => (
                  <li data-gsap-item key={product.productId} className="flex justify-between gap-3 py-3 text-sm">
                    <span className="font-semibold text-slate-900">{product.name}</span>
                    <span className="whitespace-nowrap text-amber-900">{product.stock} left</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Sparkles className="h-5 w-5 text-shop-orange" />
                  AI business insights
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  When configured, generating insights sends this seller account’s product/order aggregates to Google Gemini.
                </p>
              </div>
              <button
                type="button"
                onClick={generateInsights}
                disabled={insightsLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-shop-navy px-4 py-2 font-semibold text-white disabled:opacity-60"
              >
                {insightsLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Generate insights
              </button>
            </div>
            {insightsError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{insightsError}</p>
            )}
            {insights.length > 0 && (
              <ul className="mt-4 space-y-3">
                {insights.map((item, index) => (
                  <li data-gsap-item key={`${item.text}-${index}`} className="rounded-xl bg-shop-canvas p-3">
                    <p className="font-semibold text-slate-900">{item.text}</p>
                    <p className="mt-1 text-xs text-slate-600">Evidence: {item.evidence}</p>
                  </li>
                ))}
              </ul>
            )}
            {pricingSuggestions.length > 0 && (
              <div className="mt-4">
                <h3 className="font-semibold text-slate-900">Pricing suggestions · review only</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {pricingSuggestions.map((suggestion) => {
                    const product = analytics.products.find(
                      (item) => item.productId === suggestion.productId
                    );
                    if (!product) return null;
                    return (
                      <li key={suggestion.productId} className="rounded-lg border border-slate-200 p-3">
                        <strong>{product.name}</strong>: {formatCurrency(suggestion.suggestedPrice)} — {suggestion.rationale}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section className="mt-7 rounded-2xl border border-shop-line bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Product performance and description drafts</h2>
          <p className="mt-1 text-sm text-slate-600">
            Description requests send the selected product’s seller-provided details to Google Gemini. Nothing is saved to your listing until you edit it yourself.
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {analytics.products.length === 0 ? (
              <p className="py-6 text-sm text-slate-600">No products found for this seller account.</p>
            ) : analytics.products.map((product) => (
              <article data-gsap-item key={product.productId} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{product.name}</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {product.category} · {formatCurrency(product.currentPrice)} · {product.stock} in stock · {product.current30Days.orderedUnits} units ordered in 30 days
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => suggestDescription(product.productId)}
                    disabled={descriptionLoadingId === product.productId}
                    className="rounded-lg border border-shop-line px-3 py-2 text-sm font-semibold text-shop-navy disabled:opacity-60"
                  >
                    {descriptionLoadingId === product.productId ? "Generating..." : "Suggest description"}
                  </button>
                </div>
                {descriptionSuggestions[product.productId] && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-800">{descriptionSuggestions[product.productId]}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      AI draft only. Verify every claim; this suggestion has not changed your listing.
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
