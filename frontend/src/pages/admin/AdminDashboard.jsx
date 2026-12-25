
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { Boxes, ListOrdered, Store, UsersRound } from "lucide-react";
import AnimatedStat from "../../components/AnimatedStat.jsx";

const stats = [
  {
    title: "Total Users",
    key: "totalUsers",
    value: "Manage users",
    icon: UsersRound,
    link: "/admin/users",
    color: "bg-orange-50 text-shop-orange",
  },
  {
    title: "Total Sellers",
    key: "totalSellers",
    value: "Manage sellers",
    icon: Store,
    link: "/admin/sellers",
    color: "bg-orange-50 text-shop-orange",
  },
  {
    title: "Total Products",
    key: "totalProducts",
    value: "Manage products",
    icon: Boxes,
    link: "/admin/products",
    color: "bg-orange-50 text-shop-orange",
  },
  {
    title: "Total Orders",
    key: "totalOrders",
    value: "Manage orders",
    icon: ListOrdered,
    link: "/admin/orders",
    color: "bg-orange-50 text-shop-orange",
  },
];

export default function AdminDashboard() {
  const [statsData, setStatsData] = useState({
    totalUsers: 0,
    totalSellers: 0,
    totalProducts: null,
    totalOrders: 0,
  });

  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get("/admin/stats");
        setStatsData(response.data.stats);
        setStatsError("");
      } catch (error) {
        setStatsError(
          error.response?.data?.message ||
            "Failed to load statistics"
        );
      }
    };

    fetchStats();
  }, []);

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        {statsError && (
          <p className="mb-4 rounded-lg bg-red-100 p-3 text-red-700">
            {statsError}
          </p>
        )}

        <div className="mb-8 rounded-3xl bg-shop-navy p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-shop-orange">
            ShopKart Administration
          </p>

          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">
            Admin Dashboard
          </h1>

          <p className="mt-3 text-slate-300">
            Manage your marketplace, users, sellers, products and orders.
          </p>
        </div>

        <h2 className="mb-4 text-xl font-bold text-shop-navy">
          Management Overview
        </h2>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.key}
                data-gsap-item
                to={stat.link}
                className="rounded-2xl border border-shop-line bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div
                  className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}
                >
                  <Icon className="h-6 w-6" />
                </div>

                <h3 className="text-lg font-bold text-slate-900">
                  {stat.title}
                </h3>

                <AnimatedStat
                  className="mt-2 text-2xl font-extrabold text-slate-900"
                  value={statsData[stat.key] ?? "—"}
                />

                <p className="mt-1 text-sm text-slate-500">{stat.value}</p>

                <p className="mt-5 text-sm font-semibold text-shop-orange">
                  Open management →
                </p>
              </Link>
            );
          })}
        </div>

        <section className="mt-8 rounded-2xl border border-shop-line bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Quick Actions
          </h2>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/admin/users"
              className="rounded-lg bg-shop-navy px-5 py-3 font-semibold text-white hover:bg-[#203d5d]"
            >
              Manage Users
            </Link>

            <Link
              to="/admin/products"
              className="rounded-lg bg-shop-orange px-5 py-3 font-semibold text-white hover:bg-orange-600"
            >
              Manage Products
            </Link>

            <Link
              to="/admin/orders"
              className="rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
            >
              View Orders
            </Link>

            <Link
              to="/admin/categories"
              className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Categories
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
