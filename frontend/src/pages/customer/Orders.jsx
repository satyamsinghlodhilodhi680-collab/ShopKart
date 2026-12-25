
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  MapPin,
  CalendarDays,
  RefreshCw,
  ShoppingBag,
  Truck,
  CreditCard,
} from "lucide-react";
import api from "../../api/axios";

function formatDate(date) {
  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatStatus(status) {
  return status
    ? status
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Unknown";
}

function statusClasses(status) {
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
      return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  }
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchOrders() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/orders");

      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to load orders.");
      }

      setOrders(response.data.orders || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load orders. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.resolve().then(fetchOrders);
  }, []);

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-shop-canvas dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-shop-orange" />
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Loading your orders...
          </p>
        </div>
      </main>
    );
  }

  if (error && orders.length === 0) {
    return (
      <main className="min-h-[60vh] bg-slate-50 px-4 py-12 dark:bg-slate-950">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center dark:border-red-900 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Could not load orders
          </h1>

          <p className="mt-3 text-sm text-red-600 dark:text-red-300">
            {error}
          </p>

          <button
            type="button"
            onClick={fetchOrders}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white hover:bg-[#203d5d]"
          >
            <RefreshCw size={17} />
            Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-slate-950 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300"
        >
          <ArrowLeft size={17} />
          Continue Shopping
        </Link>

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
              My Orders
            </h1>

            <p className="mt-2 text-slate-600 dark:text-slate-400">
              View and track your orders.
            </p>
          </div>

          <div className="rounded-xl border border-shop-line bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Total orders
            </span>

            <p className="text-2xl font-bold text-shop-orange">
              {orders.length}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl bg-red-100 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
            <ShoppingBag className="mx-auto h-14 w-14 text-slate-400" />

            <h2 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
              No orders yet
            </h2>

            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Your orders will appear here after checkout.
            </p>

            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white hover:bg-[#203d5d]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <article
                key={order._id}
                data-gsap-item
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Order ID
                    </p>

                    <p className="mt-1 break-all font-semibold text-slate-900 dark:text-white">
                      {order._id}
                    </p>

                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <CalendarDays size={15} />
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="space-y-6">
                    {(order.items || []).map((item, index) => {
                      const currentStatus =
                        order.paymentMethod === "upi_qr" &&
                        order.paymentStatus !== "paid"
                          ? order.orderStatus
                          : item.orderStatus || "placed";

                      return (
                        <div
                          key={`${order._id}-${item.productId}-${index}`}
                          className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex min-w-0 items-start gap-3">
                              <div className="rounded-xl bg-orange-50 p-3 dark:bg-indigo-950">
                                <Package className="h-5 w-5 text-shop-orange dark:text-indigo-300" />
                              </div>

                              <div className="min-w-0">
                                <h3 className="font-semibold text-slate-900 dark:text-white">
                                  {item.name}
                                </h3>

                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                  Quantity: {item.quantity}
                                </p>

                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                  ₹
                                  {Number(item.price || 0).toLocaleString("en-IN")} each
                                </p>

                                <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm text-shop-navy dark:bg-indigo-950/50 dark:text-indigo-200">
                                  <Truck size={18} className="shrink-0" />
                                  Order status: {formatStatus(currentStatus)}
                                </div>
                              </div>
                            </div>

                            <p className="shrink-0 font-semibold text-slate-900 dark:text-white">
                              ₹
                              {(
                                Number(item.price || 0) *
                                Number(item.quantity || 0)
                              ).toLocaleString("en-IN")}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="my-6 border-t border-dashed border-slate-200 dark:border-slate-700" />

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                        <MapPin size={18} className="text-shop-orange" />
                        Delivery Address
                      </h3>

                      <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                        {order.customer?.fullName}
                        <br />
                        {order.shippingAddress?.address}
                        <br />
                        {order.shippingAddress?.city},{" "}
                        {order.shippingAddress?.state}
                        <br />
                        PIN: {order.shippingAddress?.pincode}
                        <br />
                        Phone: {order.customer?.phone}
                      </p>
                    </div>

                    <div>
                      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                        <CreditCard size={18} className="text-shop-orange" />
                        Payment Details
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Method:{" "}
                        {order.paymentMethod === "cod"
                          ? "Cash on Delivery"
                          : order.paymentMethod === "upi_qr"
                            ? "UPI QR"
                            : "Legacy payment"}
                      </p>

                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        Payment status:{" "}
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClasses(
                            order.paymentStatus
                          )}`}
                        >
                          {formatStatus(order.paymentStatus)}
                        </span>
                      </p>

                      <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                        ₹
                        {Number(order.subtotal || 0).toLocaleString("en-IN")}
                      </p>
                      {order.paymentMethod === "upi_qr" &&
                        order.paymentStatus !== "paid" && (
                          <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
                            {order.paymentStatus === "verification_pending"
                              ? "Payment details are awaiting admin verification."
                              : order.paymentStatus === "rejected"
                                ? "Payment was not verified. Open the order to review and resubmit."
                                : order.paymentStatus === "expired"
                                  ? "This payment request has expired."
                                  : "Complete payment and submit your UTR."}
                          </p>
                        )}
                      <Link
                        to={`/orders/${order._id}`}
                        className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-shop-navy px-4 py-2 text-sm font-semibold text-white hover:bg-[#203d5d]"
                      >
                        {order.paymentMethod === "upi_qr" &&
                        order.paymentStatus !== "paid"
                          ? "Open payment details"
                          : "View order details"}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
