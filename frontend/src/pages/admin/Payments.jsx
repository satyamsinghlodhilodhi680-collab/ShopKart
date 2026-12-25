import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BadgeCheck, RefreshCw, Search } from "lucide-react";
import api from "../../api/axios";

const initialFilters = { status: "all", search: "", from: "", to: "" };

function formatStatus(status) {
  return status
    ? status
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Unknown";
}

function formatDate(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

export default function Payments() {
  const [stats, setStats] = useState(null);
  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [verificationNotes, setVerificationNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadStats = useCallback(async () => {
    const response = await api.get("/admin/payments/stats");
    setStats(response.data.stats);
  }, []);

  const loadPayments = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(pagination.page),
      limit: "20",
      status: appliedFilters.status,
    });
    if (appliedFilters.search) params.set("search", appliedFilters.search);
    if (appliedFilters.from) params.set("from", appliedFilters.from);
    if (appliedFilters.to) params.set("to", appliedFilters.to);

    const response = await api.get(`/admin/payments?${params.toString()}`);
    setPayments(response.data.payments || []);
    setPagination(response.data.pagination);
  }, [appliedFilters, pagination.page]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadStats(), loadPayments()]);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to load payment records."));
    } finally {
      setLoading(false);
    }
  }, [loadPayments, loadStats]);

  useEffect(() => {
    Promise.resolve().then(refresh);
  }, [refresh]);

  async function openPayment(paymentId) {
    setError("");
    setMessage("");
    setPaymentDetails(null);
    setRejectionReason("");
    setVerificationNotes("");
    try {
      const response = await api.get(`/admin/payments/${paymentId}`);
      setPaymentDetails(response.data.payment);
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to load payment details.")
      );
    }
  }

  async function handleVerify() {
    if (
      !paymentDetails ||
      paymentDetails.paymentStatus !== "verification_pending"
    ) {
      return;
    }
    const confirmed = window.confirm(
      "Have you verified this UTR against the actual merchant bank/UPI records? Do not approve based only on a screenshot or the submitted reference."
    );
    if (!confirmed) return;

    setActionLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.patch(
        `/admin/payments/${paymentDetails._id}/verify`,
        { verificationNotes }
      );
      const actionMessage = response.data.message;
      setVerificationNotes("");
      await refresh();
      try {
        const detailsResponse = await api.get(
          `/admin/payments/${paymentDetails._id}`
        );
        setPaymentDetails(detailsResponse.data.payment);
      } catch {
        setError("Payment verified, but refreshed details could not be loaded.");
      }
      setMessage(actionMessage);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to verify payment."));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReject(event) {
    event.preventDefault();
    if (
      !paymentDetails ||
      paymentDetails.paymentStatus !== "verification_pending"
    ) {
      return;
    }

    setActionLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.patch(
        `/admin/payments/${paymentDetails._id}/reject`,
        { rejectionReason }
      );
      const actionMessage = response.data.message;
      setRejectionReason("");
      await refresh();
      try {
        const detailsResponse = await api.get(
          `/admin/payments/${paymentDetails._id}`
        );
        setPaymentDetails(detailsResponse.data.payment);
      } catch {
        setError("Payment rejected, but refreshed details could not be loaded.");
      }
      setMessage(actionMessage);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to reject payment."));
    } finally {
      setActionLoading(false);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setPagination((current) => ({ ...current, page: 1 }));
    setAppliedFilters({ ...filters, search: filters.search.trim() });
  }

  function changePage(page) {
    setPagination((current) => ({ ...current, page }));
  }

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              UPI Payment Verification
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Verify each transaction against the actual merchant bank/UPI
              records before approving it. A submitted UTR or screenshot is not
              proof of payment.
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}
        {message && (
          <p
            role="status"
            className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            {message}
          </p>
        )}

        <section
          aria-label="Payment summary"
          className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {[
            ["Pending verification", stats?.pendingVerification],
            ["Verified UPI payments", stats?.verifiedPayments],
            [
              "Verified UPI amount",
              stats ? formatAmount(stats.verifiedUpiRevenue) : "—",
            ],
            ["COD orders", stats?.codOrders],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border border-shop-line bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {label}
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {value ?? "—"}
              </p>
            </div>
          ))}
        </section>

        <form
          onSubmit={applyFilters}
          className="mb-6 grid gap-3 rounded-2xl border border-shop-line bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Status
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value,
                }))
              }
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All statuses</option>
              <option value="verification_pending">Pending verification</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 lg:col-span-2">
            Search UTR, order ID, customer name or email
            <span className="mt-1 flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3 dark:border-slate-700">
              <Search size={17} className="shrink-0 text-slate-400" />
              <input
                type="search"
                maxLength={100}
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    search: event.target.value,
                  }))
                }
                className="min-w-0 flex-1 bg-transparent outline-none"
              />
            </span>
          </label>
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            From
            <input
              type="date"
              value={filters.from}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  from: event.target.value,
                }))
              }
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            To
            <input
              type="date"
              value={filters.to}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  to: event.target.value,
                }))
              }
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <button
            type="submit"
            className="min-h-11 self-end rounded-xl bg-shop-navy px-4 py-2 font-semibold text-white hover:bg-[#203d5d] sm:col-span-2 lg:col-span-5 lg:justify-self-end"
          >
            Apply filters
          </button>
        </form>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <section className="rounded-2xl border border-shop-line bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Payment submissions
              </h2>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {pagination.total} total
              </span>
            </div>

            {loading ? (
              <p className="py-10 text-center text-slate-500">
                Loading payment records...
              </p>
            ) : payments.length === 0 ? (
              <p className="py-10 text-center text-slate-500 dark:text-slate-400">
                No payment submissions match these filters.
              </p>
            ) : (
              <div className="space-y-3">
                {payments.map((payment) => (
                  <button
                    key={payment._id}
                    data-gsap-item
                    type="button"
                    onClick={() => openPayment(payment._id)}
                    className={`w-full rounded-xl border p-4 text-left transition hover:border-shop-orange ${
                      paymentDetails?._id === payment._id
                        ? "border-shop-orange bg-orange-50/50 dark:bg-amber-950/20"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all font-semibold text-slate-900 dark:text-white">
                          UTR: {payment.transactionId}
                        </p>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                          {payment.user?.name || "Customer"} ·{" "}
                          {payment.user?.email || "No email"}
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Submitted {formatDate(payment.paymentSubmittedAt)}
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        {formatStatus(payment.paymentStatus)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
                      <span>Order: {payment.order?._id || payment.order}</span>
                      <span>
                        {formatAmount(payment.submittedAmount)} submitted
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => changePage(pagination.page - 1)}
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50 dark:border-slate-700"
              >
                Previous
              </button>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Page {pagination.page} of {Math.max(pagination.pages, 1)}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages || loading}
                onClick={() => changePage(pagination.page + 1)}
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50 dark:border-slate-700"
              >
                Next
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-shop-line bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Payment review
            </h2>
            {!paymentDetails ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Select a submission to review its order and audit history.
              </p>
            ) : (
              <div data-gsap-item className="mt-4 space-y-4">
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Customer
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {paymentDetails.user?.name || "Customer"}
                    </dd>
                    <dd className="text-slate-600 dark:text-slate-300">
                      {paymentDetails.user?.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Payment status
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatStatus(paymentDetails.paymentStatus)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      UPI transaction reference
                    </dt>
                    <dd className="mt-1 break-all font-semibold text-slate-900 dark:text-white">
                      {paymentDetails.transactionId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Submitted at
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatDate(paymentDetails.paymentSubmittedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Expected amount
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatAmount(paymentDetails.expectedAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Customer-reported amount
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatAmount(paymentDetails.submittedAmount)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Order
                    </dt>
                    <dd className="mt-1 break-all font-semibold text-slate-900 dark:text-white">
                      {paymentDetails.order?._id || paymentDetails.order}
                    </dd>
                    <dd className="mt-1 text-slate-600 dark:text-slate-300">
                      Order total:{" "}
                      {formatAmount(paymentDetails.order?.subtotal)}
                    </dd>
                  </div>
                </dl>

                {paymentDetails.paymentStatus === "verification_pending" && (
                  <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                    <div className="rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Check the UTR and exact amount in the merchant bank/UPI
                      records. Do not approve from a screenshot or this
                      customer-submitted form alone.
                    </div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Internal verification notes (optional)
                      <textarea
                        maxLength={1000}
                        value={verificationNotes}
                        onChange={(event) =>
                          setVerificationNotes(event.target.value)
                        }
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleVerify}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <BadgeCheck size={18} />
                      {actionLoading
                        ? "Updating..."
                        : "Verify from merchant records"}
                    </button>
                    <form onSubmit={handleReject} className="space-y-2">
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Rejection reason (customer-visible)
                        <textarea
                          required
                          minLength={3}
                          maxLength={500}
                          value={rejectionReason}
                          onChange={(event) =>
                            setRejectionReason(event.target.value)
                          }
                          rows={2}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 dark:border-slate-700 dark:bg-slate-950"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={actionLoading}
                        className="min-h-11 w-full rounded-xl border border-rose-300 px-4 py-2 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        Reject payment
                      </button>
                    </form>
                  </div>
                )}

                {paymentDetails.rejectionReason && (
                  <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                    Rejection reason: {paymentDetails.rejectionReason}
                  </p>
                )}

                {paymentDetails.adminVerificationNotes && (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    Internal notes: {paymentDetails.adminVerificationNotes}
                  </p>
                )}

                {Array.isArray(paymentDetails.auditHistory) &&
                  paymentDetails.auditHistory.length > 0 && (
                    <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        Audit history
                      </h3>
                      <ul className="mt-3 space-y-3">
                        {paymentDetails.auditHistory.map((entry, index) => (
                          <li
                            key={`${entry.action}-${entry.changedAt}-${index}`}
                            className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800"
                          >
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {formatStatus(entry.action)} by{" "}
                              {entry.actor?.name || entry.actorRole}
                            </p>
                            <p className="mt-1 text-slate-500 dark:text-slate-400">
                              {formatDate(entry.changedAt)}
                            </p>
                            {entry.reason && (
                              <p className="mt-1 text-slate-600 dark:text-slate-300">
                                {entry.reason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
