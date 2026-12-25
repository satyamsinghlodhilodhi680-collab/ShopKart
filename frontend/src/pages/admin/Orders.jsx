
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Package,
  User,
  MapPin,
  CreditCard,
  CalendarDays,
} from "lucide-react";
import api from "../../api/axios";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/orders");

      setOrders(response.data.orders || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load orders."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(fetchOrders);
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        order._id?.toLowerCase().includes(searchText) ||
        order.customer?.fullName?.toLowerCase().includes(searchText) ||
        order.customer?.phone?.includes(searchText) ||
        order.items?.some((item) =>
          item.name?.toLowerCase().includes(searchText)
        );

      const matchesStatus =
        statusFilter === "all" ||
        order.items?.some(
          (item) => item.orderStatus === statusFilter
        );

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const formatStatus = (status = "placed") =>
    status.charAt(0).toUpperCase() + status.slice(1);

  const statusColor = (status) => {
    const colors = {
      placed: "bg-sky-100 text-sky-800",
      confirmed: "bg-orange-50 text-shop-navy",
      shipped: "bg-amber-100 text-amber-800",
      delivered: "bg-emerald-100 text-emerald-800",
      cancelled: "bg-rose-100 text-rose-800",
    };

    return colors[status] || "bg-gray-100 text-gray-700";
  };

  if (loading) {
    return (
      <div className="p-6 text-center">
        Loading orders...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <p className="mb-4 text-red-600">{error}</p>
        <button
          onClick={fetchOrders}
          className="rounded-lg bg-shop-navy px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <main className="min-h-screen space-y-6 bg-shop-canvas p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-shop-navy">
            Orders Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage and monitor all customer orders.
          </p>
        </div>

        <button
          onClick={fetchOrders}
          className="flex items-center gap-2 rounded-lg border px-4 py-2 hover:bg-gray-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-shop-line bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Orders</p>
            <Package className="text-shop-orange" />
          </div>
          <h2 className="mt-2 text-3xl font-bold">
            {orders.length}
          </h2>
        </div>

        <div className="rounded-xl border border-shop-line bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Order Value</p>
            <CreditCard className="text-green-600" />
          </div>
          <h2 className="mt-2 text-3xl font-bold">
            ₹
            {orders
              .reduce((total, order) => total + order.subtotal, 0)
              .toLocaleString("en-IN")}
          </h2>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-3 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, customer or product..."
            className="w-full rounded-xl border border-shop-line py-2.5 pl-10 pr-4 outline-none focus:border-shop-orange"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-shop-line px-4 py-2.5 outline-none focus:border-shop-orange"
        >
          <option value="all">All Statuses</option>
          <option value="placed">Placed</option>
          <option value="confirmed">Confirmed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="space-y-5">
        {filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-shop-line bg-white p-10 text-center text-gray-500">
            No orders found.
          </div>
        ) : (
          filteredOrders.map((order) => (
            <article
              key={order._id}
              data-gsap-item
              className="overflow-hidden rounded-xl border border-shop-line bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-shop-line bg-shop-canvas p-4">
                <div>
                  <p className="text-xs text-gray-500">Order ID</p>
                  <p className="font-semibold text-gray-800">
                    #{order._id}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <CalendarDays size={16} />
                  {new Date(order.createdAt).toLocaleString("en-IN")}
                </div>
              </div>

              <div className="grid gap-5 p-4 md:grid-cols-2">
                <section>
                  <h3 className="mb-3 flex items-center gap-2 font-semibold">
                    <User size={18} />
                    Customer Details
                  </h3>

                  <p className="text-sm text-gray-700">
                    {order.customer?.fullName}
                  </p>
                  <p className="text-sm text-gray-500">
                    {order.customer?.phone}
                  </p>
                  <p className="mt-3 flex items-start gap-2 text-sm text-gray-600">
                    <MapPin size={17} className="shrink-0" />
                    {[
                      order.shippingAddress?.address,
                      order.shippingAddress?.city,
                      order.shippingAddress?.state,
                      order.shippingAddress?.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </section>

                <section>
                  <h3 className="mb-3 flex items-center gap-2 font-semibold">
                    <CreditCard size={18} />
                    Payment Details
                  </h3>

                  <p className="text-sm text-gray-600">
                    Method: {order.paymentMethod?.toUpperCase()}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Payment Status: {formatStatus(order.paymentStatus)}
                  </p>
                  <p className="mt-2 text-lg font-bold text-gray-800">
                    Total: ₹{order.subtotal?.toLocaleString("en-IN")}
                  </p>
                </section>
              </div>

              <div className="border-t p-4">
                <h3 className="mb-3 flex items-center gap-2 font-semibold">
                  <Package size={18} />
                  Ordered Products
                </h3>

                <div className="space-y-3">
                  {(order.items || []).map((item, index) => (
                    <div
                      key={`${item.productId}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-shop-line p-3"
                    >
                      <div>
                        <p className="font-medium text-gray-800">
                          {item.name}
                        </p>
                        <p className="text-sm text-gray-500">
                          ₹{item.price} × {item.quantity}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Seller: {item.seller?.name || "Seller details unavailable"}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${statusColor(item.orderStatus)}`}
                        >
                          {formatStatus(item.orderStatus)}
                        </span>
                        <p className="mt-2 font-semibold">
                          ₹{item.price * item.quantity}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </main>
  );
}
