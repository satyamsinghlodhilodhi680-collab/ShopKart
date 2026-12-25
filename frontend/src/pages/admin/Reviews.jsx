import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, Star } from "lucide-react";
import api from "../../api/axios";

const PAGE_SIZE = 20;

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/reviews", {
        params: {
          page,
          limit: PAGE_SIZE,
          ...(statusFilter !== "all" && { status: statusFilter }),
        },
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Reviews could not be loaded.");
      }
      setReviews(response.data.reviews || []);
      setPages(response.data.pagination?.pages || 0);
      setTotal(response.data.pagination?.total || 0);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Reviews could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    Promise.resolve().then(loadReviews);
  }, [loadReviews]);

  async function changeReviewStatus(review) {
    setBusyId(review._id);
    setError("");
    setNotice("");
    try {
      const nextStatus =
        review.status === "published" ? "hidden" : "published";
      const response = await api.patch(`/admin/reviews/${review._id}`, {
        status: nextStatus,
        reason: reasons[review._id] || "",
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Review moderation failed.");
      }
      setNotice(response.data.message || "Review moderation saved.");
      setReasons((current) => ({ ...current, [review._id]: "" }));
      await loadReviews();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Review moderation failed."
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-6 bg-shop-canvas p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
            Marketplace management
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Product reviews
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {total} {statusFilter === "all" ? "total" : statusFilter} reviews
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">
            Status
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="ml-2 rounded-lg border border-shop-line bg-white px-3 py-2"
            >
              <option value="all">All reviews</option>
              <option value="published">Published</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <button
            type="button"
            onClick={loadReviews}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-shop-line bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 rounded-xl bg-white p-12 text-slate-600">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading reviews...
        </div>
      ) : reviews.length ? (
        <div className="space-y-4">
          {reviews.map((review) => (
            <article
              key={review._id}
              data-gsap-item
              className="rounded-2xl border border-shop-line bg-white p-4 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-bold text-shop-orange">
                      <Star className="h-4 w-4 fill-current" />
                      {review.rating} / 5
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        review.status === "published"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {review.status}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-slate-900">
                    {review.title || "Untitled review"}
                  </h2>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {review.comment}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Product: {review.product?.name || "Product removed"} · Customer:{" "}
                    {review.customer?.name || "Account unavailable"} ·{" "}
                    {new Date(review.createdAt).toLocaleString()}
                  </p>
                  {review.moderationHistory?.length > 0 && (
                    <details className="mt-3 text-xs text-slate-600">
                      <summary className="cursor-pointer font-semibold">
                        Moderation history ({review.moderationHistory.length})
                      </summary>
                      <ul className="mt-2 space-y-1">
                        {[...review.moderationHistory].reverse().map((event, index) => (
                          <li key={`${event.changedAt}-${index}`}>
                            {event.fromStatus} → {event.toStatus}
                            {event.moderator?.name
                              ? ` by ${event.moderator.name}`
                              : ""}
                            {event.reason ? `: ${event.reason}` : ""}
                            {event.changedAt
                              ? ` · ${new Date(event.changedAt).toLocaleString()}`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                <div className="w-full sm:w-64">
                  <label className="block text-xs font-semibold text-slate-600">
                    Moderation note (optional)
                    <textarea
                      value={reasons[review._id] || ""}
                      onChange={(event) =>
                        setReasons((current) => ({
                          ...current,
                          [review._id]: event.target.value,
                        }))
                      }
                      maxLength={500}
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-shop-line px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => changeReviewStatus(review)}
                    disabled={busyId === review._id}
                    className={`mt-2 w-full rounded-lg px-3 py-2 text-sm font-bold text-white disabled:opacity-60 ${
                      review.status === "published"
                        ? "bg-red-700 hover:bg-red-800"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {busyId === review._id
                      ? "Saving..."
                      : review.status === "published"
                        ? "Hide review"
                        : "Unhide review"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
            No reviews match this status.
          </p>
        )
      )}

      {!loading && pages > 1 && (
        <nav aria-label="Admin review pages" className="flex items-center justify-center gap-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}
