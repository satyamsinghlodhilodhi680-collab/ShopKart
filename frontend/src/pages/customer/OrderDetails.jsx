
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  MapPin,
  CalendarDays,
  CreditCard,
  Truck,
  RefreshCw,
  CheckCircle2,
  Clock3,
  ShoppingBag,
  QrCode,
} from "lucide-react";
import api from "../../api/axios";

function formatDate(date) {
  if (!date) return "Not available";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatStatus(status) {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusStyle(status) {
  switch (status) {
    case "delivered":
    case "paid":
    case "verified":
      return "bg-emerald-100 text-emerald-800 dark:bg-green-950 dark:text-green-300";
    case "cancelled":
    case "failed":
    case "rejected":
    case "expired":
      return "bg-rose-100 text-rose-800 dark:bg-red-950 dark:text-red-300";
    case "shipped":
      return "bg-sky-100 text-sky-800 dark:bg-blue-950 dark:text-blue-300";
    default:
      return "bg-orange-50 text-shop-navy dark:bg-amber-950 dark:text-amber-300";
  }
}

export default function OrderDetails() {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [upiConfiguration, setUpiConfiguration] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [paymentConfigError, setPaymentConfigError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [submittedAmount, setSubmittedAmount] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    setError("");
    setPaymentConfigError("");

    try {
      const response = await api.get(`/orders/${id}`);

      if (!response.data.success || !response.data.order) {
        throw new Error(response.data.message || "Order not found.");
      }

      const loadedOrder = response.data.order;
      setOrder(loadedOrder);
      setSubmittedAmount((current) =>
        current || Number(loadedOrder.subtotal || 0).toFixed(2)
      );
      if (loadedOrder.paymentMethod === "upi_qr") {
        const canPay =
          ["pending", "rejected"].includes(loadedOrder.paymentStatus) &&
          ["awaiting_payment", "payment_issue"].includes(
            loadedOrder.orderStatus
          );
        const requests = [
          api.get(`/orders/${id}/upi/payments`),
          ...(canPay ? [api.get("/orders/upi/config")] : []),
        ];
        const [historyResult, configurationResult] =
          await Promise.allSettled(requests);
        if (historyResult.status === "fulfilled") {
          setPaymentHistory(historyResult.value.data.payments || []);
        } else {
          setPaymentHistory([]);
        }
        if (canPay && configurationResult?.status === "fulfilled") {
          setUpiConfiguration(configurationResult.value.data.configuration);
        } else {
          setUpiConfiguration(null);
          if (canPay) {
            setPaymentConfigError(
              configurationResult?.reason?.response?.data?.message ||
                "UPI payment instructions are temporarily unavailable."
            );
          }
        }
      } else {
        setUpiConfiguration(null);
        setPaymentHistory([]);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load order details."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  async function handleSubmitPayment(event) {
    event.preventDefault();
    setPaymentError("");
    setPaymentMessage("");
    setSubmittingPayment(true);

    try {
      const response = await api.post(`/orders/${id}/upi/payment`, {
        transactionId: transactionId.trim(),
        submittedAmount,
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to submit payment.");
      }
      setPaymentMessage(
        "Payment details submitted. Your order will be confirmed after admin verification."
      );
      setTransactionId("");
      await fetchOrder();
    } catch (err) {
      setPaymentError(
        err.response?.data?.message ||
          err.message ||
          "Unable to submit payment details."
      );
    } finally {
      setSubmittingPayment(false);
    }
  }

  useEffect(() => {
    Promise.resolve().then(fetchOrder);
  }, [fetchOrder]);

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-shop-canvas dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-shop-orange" />
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Loading order details...
          </p>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-[60vh] bg-shop-canvas px-4 py-12 dark:bg-slate-950">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Package className="mx-auto h-12 w-12 text-slate-400" />

          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            Order not found
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-400">
            {error || "We couldn't find this order."}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={fetchOrder}
              className="inline-flex items-center gap-2 rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white hover:bg-[#203d5d]"
            >
              <RefreshCw size={17} />
              Try Again
            </button>

            <Link
              to="/orders"
              className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 dark:border-slate-700 dark:text-white"
            >
              My Orders
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const steps = [
    { label: "Order Placed", value: "placed" },
    { label: "Confirmed", value: "confirmed" },
    { label: "Shipped", value: "shipped" },
    { label: "Delivered", value: "delivered" },
  ];

  const currentStep = steps.findIndex(
    (step) => step.value === order.orderStatus
  );

  const isCancelled = order.orderStatus === "cancelled";
  const isPendingPayment = [
    "awaiting_payment",
    "payment_verification_pending",
    "payment_issue",
    "expired",
    "pending_payment",
  ].includes(order.orderStatus);
  const canSubmitUpi =
    order.paymentMethod === "upi_qr" &&
    ["pending", "rejected"].includes(order.paymentStatus) &&
    ["awaiting_payment", "payment_issue"].includes(order.orderStatus);

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-slate-950 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/orders"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-shop-orange dark:text-slate-300"
        >
          <ArrowLeft size={17} />
          Back to My Orders
        </Link>

        <div className="mb-8 flex items-start gap-4">
          <div className="rounded-2xl bg-orange-50 p-3 text-shop-orange dark:bg-indigo-950">
            <Package size={30} />
          </div>

          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              Order Details
            </h1>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Order information and delivery status.
            </p>
          </div>
        </div>

        <section className="mb-6 rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Order ID
              </p>
              <p className="mt-1 break-all font-bold text-slate-900 dark:text-white">
                {order._id}
              </p>

              <p className="mt-3 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <CalendarDays size={16} />
                Placed on {formatDate(order.createdAt)}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${getStatusStyle(
                order.orderStatus
              )}`}
            >
              {formatStatus(order.orderStatus)}
            </span>
          </div>

          {isPendingPayment ? (
            <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {order.paymentStatus === "verification_pending"
                ? "Your payment details are being checked. The seller will receive this order only after verification."
                : order.orderStatus === "expired"
                  ? "This UPI payment request has expired. Place a new order to pay."
                  : order.paymentStatus === "rejected"
                    ? "The submitted payment could not be verified. Review the reason below and submit a new UTR if you have completed payment."
                    : "Complete the UPI payment and submit its transaction reference. The seller will receive this order only after verification."}
            </p>
          ) : !isCancelled && (
            <div className="mt-8">
              <h2 className="mb-5 font-bold text-slate-900 dark:text-white">
                Order Progress
              </h2>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {steps.map((step, index) => {
                  const completed = currentStep >= index;

                  return (
                    <div key={step.value} className="flex items-center gap-2">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          completed
                            ? "bg-shop-navy text-white"
                            : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <Clock3 size={18} />
                        )}
                      </div>

                      <span
                        className={`text-sm font-medium ${
                          completed
                            ? "text-slate-900 dark:text-white"
                            : "text-slate-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isCancelled && (
            <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              This order has been cancelled.
            </p>
          )}
        </section>

        {order.paymentMethod === "upi_qr" && (
          <section className="mb-6 rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
              <QrCode className="text-shop-orange" size={22} />
              UPI QR Payment
            </h2>

            {order.paymentStatus === "paid" && (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                Payment verified. Your order is confirmed.
              </p>
            )}

            {order.paymentStatus === "verification_pending" && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Your UTR is awaiting manual verification against merchant
                records. Do not submit another payment.
              </p>
            )}

            {paymentMessage && (
              <p
                role="status"
                className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                {paymentMessage}
              </p>
            )}

            {paymentError && (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
              >
                {paymentError}
              </p>
            )}

            {canSubmitUpi && upiConfiguration && (
              <div className="mt-5 grid gap-6 md:grid-cols-[240px_1fr]">
                <div className="flex flex-col items-center rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
                  <img
                    src={upiConfiguration.qrImageUrl}
                    alt={`UPI payment QR for ${upiConfiguration.merchantName}`}
                    className="h-52 w-52 rounded-xl bg-white object-contain p-2"
                  />
                  <p className="mt-3 text-center font-semibold text-slate-900 dark:text-white">
                    {upiConfiguration.merchantName}
                  </p>
                  <p className="mt-1 break-all text-center text-sm text-slate-600 dark:text-slate-300">
                    {upiConfiguration.merchantUpiId}
                  </p>
                </div>

                <div>
                  <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {upiConfiguration.instructions}
                  </p>
                  <p className="mt-4 rounded-xl bg-orange-50 p-3 text-sm font-semibold text-shop-navy dark:bg-amber-950/40 dark:text-amber-200">
                    Pay exactly ₹
                    {Number(order.subtotal || 0).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    . This QR does not set an amount automatically.
                  </p>

                  {paymentConfigError && (
                    <p role="alert" className="mt-4 text-sm text-red-700">
                      {paymentConfigError}
                    </p>
                  )}

                  <form
                    onSubmit={handleSubmitPayment}
                    className="mt-5 space-y-4"
                  >
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                      UPI transaction ID / UTR
                      <input
                        type="text"
                        required
                        minLength={8}
                        maxLength={40}
                        pattern="[A-Za-z0-9][A-Za-z0-9-]{7,39}"
                        autoComplete="off"
                        autoCapitalize="characters"
                        value={transactionId}
                        onChange={(event) =>
                          setTransactionId(event.target.value)
                        }
                        className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-shop-orange focus:ring-2 focus:ring-shop-orange/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </label>

                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Amount paid (₹)
                      <input
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        value={submittedAmount}
                        onChange={(event) =>
                          setSubmittedAmount(event.target.value)
                        }
                        className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-shop-orange focus:ring-2 focus:ring-shop-orange/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submittingPayment}
                      className="min-h-11 w-full rounded-xl bg-shop-navy px-4 py-3 font-semibold text-white transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                    >
                      {submittingPayment
                        ? "Submitting..."
                        : "Submit payment details"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {canSubmitUpi && !upiConfiguration && paymentConfigError && (
              <p role="alert" className="mt-4 text-sm text-red-700">
                {paymentConfigError}
              </p>
            )}

            {paymentHistory.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  UPI submission history
                </h3>
                <div className="mt-3 space-y-3">
                  {paymentHistory.map((payment) => (
                    <div
                      key={payment.id}
                      className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="break-all text-sm font-semibold text-slate-900 dark:text-white">
                          UTR: {payment.transactionId}
                        </p>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                            payment.paymentStatus
                          )}`}
                        >
                          {formatStatus(payment.paymentStatus)}
                        </span>
                      </div>
                      {payment.rejectionReason && (
                        <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">
                          Reason: {payment.rejectionReason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                <ShoppingBag className="text-shop-orange" size={22} />
                Ordered Items
              </h2>

              <div className="space-y-5">
                {(order.items || []).map((item, index) => (
                  <div
                    key={`${item.productId}-${index}`}
                    className="flex items-start justify-between gap-4"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="rounded-xl bg-orange-50 p-3 dark:bg-indigo-950">
                        <Package
                          size={22}
                          className="text-shop-orange dark:text-indigo-300"
                        />
                      </div>

                      <div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          {item.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Quantity: {item.quantity}
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          ₹{Number(item.price || 0).toLocaleString("en-IN")} each
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 font-bold text-slate-900 dark:text-white">
                      ₹
                      {(
                        Number(item.price || 0) *
                        Number(item.quantity || 0)
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                <MapPin className="text-shop-orange" size={22} />
                Delivery Address
              </h2>

              <p className="font-semibold text-slate-900 dark:text-white">
                {order.customer?.fullName}
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                {order.shippingAddress?.address}
                <br />
                {order.shippingAddress?.city},{" "}
                {order.shippingAddress?.state}
                <br />
                PIN: {order.shippingAddress?.pincode}
                <br />
                Mobile: {order.customer?.phone}
              </p>
            </section>
          </div>

          <aside className="h-fit rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Payment Summary
            </h2>

            <div className="mt-5 flex items-center gap-3">
              <div className="rounded-xl bg-orange-50 p-3 dark:bg-indigo-950">
                <CreditCard className="text-shop-orange dark:text-indigo-300" />
              </div>

              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {order.paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : order.paymentMethod === "upi_qr"
                      ? "UPI QR"
                      : "Legacy payment"}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Payment method
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-sm text-slate-600 dark:text-slate-300">
                Payment Status
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                  order.paymentStatus
                )}`}
              >
                {formatStatus(order.paymentStatus)}
              </span>
            </div>

            <div className="my-5 border-t border-dashed border-slate-200 dark:border-slate-700" />

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">
                Total Amount
              </span>
              <span className="text-2xl font-bold text-shop-navy">
                ₹{Number(order.subtotal || 0).toLocaleString("en-IN")}
              </span>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <div className="flex items-start gap-3">
                <Truck
                  size={20}
                  className="mt-0.5 shrink-0 text-shop-orange"
                />
                <p className="text-sm leading-5 text-slate-600 dark:text-slate-300">
                  {order.orderStatus === "delivered"
                    ? "Your order has been delivered."
                    : order.orderStatus === "cancelled"
                      ? "This order is cancelled."
                      : isPendingPayment
                        ? "This order is waiting for verified payment."
                        : "Your order status will update as it moves through delivery."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchOrder}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
            >
              <RefreshCw size={17} />
              Refresh Status
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}
