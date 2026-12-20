import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LoaderCircle, Pencil, Send, Star, Trash2 } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../hooks/useAuth.js";

const PAGE_SIZE = 10;

function ReviewStars({ rating }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden="true"
          className={`h-4 w-4 ${
            value <= rating
              ? "fill-amber-400 text-amber-400"
              : "text-slate-300"
          }`}
        />
      ))}
    </span>
  );
}

export default function ProductReviews({ productId, onStatsChange }) {
  const { user } = useAuth();
  const location = useLocation();
  const [reviewState, setReviewState] = useState({
    productId: "",
    page: 0,
    version: -1,
    reviews: [],
    ownReview: null,
    summary: { averageRating: 0, numReviews: 0 },
    pages: 0,
    loading: true,
    error: "",
  });
  const [pageSelection, setPageSelection] = useState({
    productId: "",
    page: 1,
  });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const page =
    pageSelection.productId === productId ? pageSelection.page : 1;
  const requestMatches =
    reviewState.productId === productId &&
    reviewState.page === page &&
    reviewState.version === refreshVersion;
  const loading = !requestMatches || reviewState.loading;
  const error = requestMatches ? reviewState.error : "";
  const reviews = requestMatches ? reviewState.reviews : [];
  const ownReview =
    reviewState.productId === productId ? reviewState.ownReview : null;
  const summary =
    reviewState.productId === productId
      ? reviewState.summary
      : { averageRating: 0, numReviews: 0 };
  const pages = requestMatches ? reviewState.pages : 0;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    api
      .get(`/products/${productId}/reviews`, {
        params: { page, limit: PAGE_SIZE },
        signal: controller.signal,
      })
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Reviews could not be loaded.");
        }
        if (active) {
          const nextSummary = response.data.summary || {
            averageRating: 0,
            numReviews: 0,
          };
          setReviewState({
            productId,
            page,
            version: refreshVersion,
            reviews: response.data.reviews || [],
            ownReview: response.data.ownReview || null,
            summary: nextSummary,
            pages: response.data.pagination?.pages || 0,
            loading: false,
            error: "",
          });
          onStatsChange?.(nextSummary);
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== "ERR_CANCELED") {
          setReviewState({
            productId,
            page,
            version: refreshVersion,
            reviews: [],
            ownReview: null,
            summary: { averageRating: 0, numReviews: 0 },
            pages: 0,
            loading: false,
            error:
              requestError.response?.data?.message ||
              requestError.message ||
              "Reviews could not be loaded.",
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productId, page, refreshVersion, onStatsChange]);

  function startEditing(review) {
    setRating(review.rating);
    setTitle(review.title || "");
    setComment(review.comment || "");
    setEditing(true);
    setConfirmDelete(false);
    setFormError("");
    setNotice("");
  }

  async function submitReview(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setFormError("Choose a rating from 1 to 5 stars.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = { rating, title, comment };
      const response = ownReview
        ? await api.put(`/reviews/${ownReview._id}`, payload)
        : await api.post(`/products/${productId}/reviews`, payload);
      setReviewState((current) => ({
        ...current,
        productId,
        ownReview: response.data.review || current.ownReview,
      }));
      if (response.data.summary) onStatsChange?.(response.data.summary);
      setNotice(response.data.message || "Review saved.");
      setEditing(false);
      setRating(0);
      setTitle("");
      setComment("");
      setPageSelection({ productId, page: 1 });
      setRefreshVersion((current) => current + 1);
    } catch (requestError) {
      setFormError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Your review could not be saved."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteReview() {
    if (!ownReview) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setSubmitting(true);
    setFormError("");
    setNotice("");
    try {
      const response = await api.delete(`/reviews/${ownReview._id}`);
      setReviewState((current) => ({
        ...current,
        productId,
        ownReview: null,
      }));
      if (response.data.summary) onStatsChange?.(response.data.summary);
      setNotice(response.data.message || "Review deleted.");
      setConfirmDelete(false);
      setPageSelection({ productId, page: 1 });
      setRefreshVersion((current) => current + 1);
    } catch (requestError) {
      setFormError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Your review could not be deleted."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="product-reviews"
      aria-labelledby="product-reviews-heading"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-amber-600">
            Customer feedback
          </p>
          <h2
            id="product-reviews-heading"
            className="mt-1 text-2xl font-extrabold text-slate-900"
          >
            Reviews &amp; Ratings
          </h2>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <ReviewStars rating={Math.round(summary.averageRating)} />
          <span>
            {summary.numReviews
              ? `${Number(summary.averageRating).toFixed(2)} · ${summary.numReviews} ${
                  summary.numReviews === 1 ? "review" : "reviews"
                }`
              : "No reviews yet"}
          </span>
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {formError && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {user?.role === "customer" ? (
        ownReview && !editing ? (
          <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <ReviewStars rating={ownReview.rating} />
                <h3 className="mt-2 font-bold text-slate-900">
                  {ownReview.title || "Your review"}
                </h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                  {ownReview.comment}
                </p>
                {ownReview.status === "hidden" && (
                  <p role="status" className="mt-2 text-xs font-medium text-amber-800">
                    This review is hidden from the public by moderation.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEditing(ownReview)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={deleteReview}
                  disabled={submitting}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  {confirmDelete ? "Confirm delete" : "Delete"}
                </button>
                {confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={submitReview}
            className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
          >
            <h3 className="font-bold text-slate-900">
              {ownReview ? "Edit your review" : "Write a review"}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Reviews are available after the product is delivered in your order.
            </p>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-slate-700">
                Your rating
              </legend>
              <div role="radiogroup" aria-label="Your rating" className="mt-2 flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} out of 5 stars`}
                    onClick={() => setRating(value)}
                    className="rounded p-1 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        value <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="mt-4 block text-sm font-semibold text-slate-700">
              Review title (optional)
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
              />
            </label>
            <label className="mt-4 block text-sm font-semibold text-slate-700">
              Your review
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={2000}
                required
                rows={4}
                className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting ? "Saving..." : "Submit review"}
              </button>
              {ownReview && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setFormError("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )
      ) : (
        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <Link
            to="/login"
            state={{ from: location }}
            className="font-bold text-indigo-700 underline"
          >
            Sign in as a customer
          </Link>{" "}
          to write a review.
        </p>
      )}

      <div className="mt-7 border-t border-slate-100 pt-6">
        <h3 className="font-bold text-slate-900">Customer reviews</h3>
        {loading ? (
          <p role="status" className="mt-4 text-sm text-slate-500">
            Loading reviews...
          </p>
        ) : reviews.length ? (
          <div className="mt-4 divide-y divide-slate-100">
            {reviews.map((review) => (
              <article key={review._id} className="py-4 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ReviewStars rating={review.rating} />
                  <time
                    dateTime={review.createdAt}
                    className="text-xs text-slate-500"
                  >
                    {new Date(review.createdAt).toLocaleDateString()}
                  </time>
                </div>
                <h4 className="mt-2 font-semibold text-slate-900">
                  {review.title || "Customer review"}
                </h4>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {review.comment}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {review.customer?.name || "ShopKart customer"} · Verified delivered purchase
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            {error ? "Reviews could not be displayed." : "No published reviews yet."}
          </p>
        )}

        {!loading && pages > 1 && (
          <nav
            aria-label="Review pages"
            className="mt-5 flex items-center justify-center gap-4"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPageSelection({ productId, page: page - 1 })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {page} of {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPageSelection({ productId, page: page + 1 })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
