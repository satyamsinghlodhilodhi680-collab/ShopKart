import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CreditCard, LoaderCircle, MapPin, Package, RefreshCw, UserRound } from "lucide-react";
import api from "../../api/axios";

const orderStatuses = ["confirmed", "shipped", "delivered", "cancelled"];

function formatStatus(status) {
  return status
    ? status
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Placed";
}

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Date unavailable";
}

export default function SellerOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyItem, setBusyItem] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/orders/seller/orders");
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to load seller orders.");
      }
      setOrders(response.data.orders || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load seller orders."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadOrders);
  }, [loadOrders]);

  async function updateStatus(order, item, orderStatus) {
    const key = `${order._id}:${item.productId}`;
    setBusyItem(key);
    setError("");
    setNotice("");
    try {
      const response = await api.patch(
        `/orders/seller/orders/${order._id}/items/${item.productId}/status`,
        { orderStatus }
      );
      if (!response.data.success || !response.data.order) {
        throw new Error(response.data.message || "Unable to update order status.");
      }
      setOrders((current) =>
        current.map((entry) =>
          entry._id === order._id ? response.data.order : entry
        )
      );
      setNotice("Order status updated.");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Order status could not be updated."
      );
    } finally {
      setBusyItem("");
    }
  }

  return (
    <main className="min-h-screen bg-shop-canvas p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">Seller workspace</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">Customer orders</h1>
            <p className="mt-2 text-sm text-slate-600">View your order items and update their fulfillment status.</p>
          </div>
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-shop-line bg-white px-4 py-2 text-sm font-semibold text-shop-navy disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </header>

        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
            {error}
            <button type="button" onClick={loadOrders} className="font-semibold underline">Try again</button>
          </div>
        )}

        {loading ? (
          <div role="status" className="flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-shop-line bg-white text-slate-600">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-shop-line bg-white px-6 py-16 text-center">
            <Package className="mx-auto h-12 w-12 text-slate-400" />
            <h2 className="mt-4 text-xl font-bold text-shop-navy">No orders yet</h2>
            <p className="mt-2 text-sm text-slate-600">Orders containing your products will appear here.</p>
          </section>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <article data-gsap-item key={order._id} className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-shop-line bg-white p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order</p>
                    <p className="mt-1 break-all font-bold text-shop-navy">#{order._id}</p>
                  </div>
                  <p className="inline-flex items-center gap-2 text-sm text-slate-500">
                    <CalendarDays className="h-4 w-4" />
                    {formatDate(order.createdAt)}
                  </p>
                </header>

                <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_280px]">
                  <div className="space-y-3">
                    {(order.items || []).map((item) => {
                      const key = `${order._id}:${item.productId}`;
                      return (
                        <section key={key} className="rounded-xl border border-shop-line p-4">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="min-w-0">
                              <h2 className="font-bold text-shop-navy">{item.name || "Product"}</h2>
                              <p className="mt-1 text-sm text-slate-600">
                                {Number(item.quantity || 0)} × ₹{Number(item.price || 0).toLocaleString("en-IN")}
                              </p>
                              <p className="mt-2 font-semibold text-slate-900">
                                Item total: ₹{(Number(item.quantity || 0) * Number(item.price || 0)).toLocaleString("en-IN")}
                              </p>
                            </div>
                            <div className="flex min-w-48 flex-col gap-2">
                              <label htmlFor={`status-${key}`} className="text-xs font-semibold text-slate-600">
                                Fulfillment status
                              </label>
                              <select
                                id={`status-${key}`}
                                value={item.orderStatus || "placed"}
                                onChange={(event) => updateStatus(order, item, event.target.value)}
                                disabled={busyItem === key}
                                className="min-h-10 rounded-lg border border-shop-line bg-white px-3 text-sm text-shop-navy focus:border-shop-orange focus:outline-none"
                              >
                                <option value="placed" disabled>{formatStatus(item.orderStatus || "placed")}</option>
                                {orderStatuses.map((status) => (
                                  <option key={status} value={status}>{formatStatus(status)}</option>
                                ))}
                              </select>
                              {busyItem === key && (
                                <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Saving...
                                </span>
                              )}
                            </div>
                          </div>
                        </section>
                      );
                    })}
                  </div>

                  <aside className="space-y-4 rounded-xl bg-shop-canvas p-4 text-sm">
                    <div className="flex items-start gap-3">
                      <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-shop-orange" />
                      <div>
                        <p className="font-semibold text-shop-navy">{order.customer?.fullName || "Customer"}</p>
                        <p className="mt-1 text-slate-600">{order.customer?.phone || "Phone unavailable"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-shop-orange" />
                      <p className="text-slate-600">
                        {[order.shippingAddress?.address, order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.pincode].filter(Boolean).join(", ") || "Address unavailable"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-4 w-4 shrink-0 text-shop-orange" />
                      <p className="text-slate-600">
                        {order.paymentMethod === "cod"
                          ? "Cash on Delivery"
                          : order.paymentMethod === "upi_qr"
                            ? "UPI QR"
                            : "Legacy payment"}
                        {order.paymentStatus ? ` · ${formatStatus(order.paymentStatus)}` : ""}
                      </p>
                    </div>
                    <div className="border-t border-shop-line pt-3">
                      <p className="text-slate-500">Your item subtotal</p>
                      <p className="mt-1 text-lg font-extrabold text-shop-navy">₹{Number(order.subtotal || 0).toLocaleString("en-IN")}</p>
                    </div>
                  </aside>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
