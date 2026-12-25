import { useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  ListOrdered,
  LogOut,
  MessageSquareText,
  QrCode,
  Tags,
  Users,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import GsapRoute from "../components/GsapRoute.jsx";
import useGsapSidebar from "../hooks/useGsapSidebar.js";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/sellers", label: "Sellers", icon: Users },
  { to: "/admin/products", label: "Products", icon: Boxes },
  { to: "/admin/orders", label: "Orders", icon: ListOrdered },
  { to: "/admin/payments", label: "UPI Payments", icon: QrCode },
  { to: "/admin/categories", label: "Categories", icon: Tags },
  { to: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const sidebarRef = useRef(null);
  useGsapSidebar(sidebarRef);

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);
    try {
      await logout();
      navigate("/admin/login", { replace: true });
    } catch (error) {
      setLogoutError(
        error.response?.data?.message || "Logout failed. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-shop-canvas lg:flex">
      <aside ref={sidebarRef} className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-shop-navy p-5 text-white lg:flex">
        <Link to="/admin/dashboard" className="mb-8 block">
          <p className="text-xl font-extrabold tracking-tight">
            ShopKart <span className="text-shop-orange">Admin</span>
          </p>
          <p className="mt-1 text-xs text-slate-300">Marketplace management</p>
        </Link>
        <nav aria-label="Admin navigation" className="flex flex-1 flex-col gap-2">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/admin/dashboard"}
                className={({ isActive }) =>
                  `inline-flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold ${
                    isActive
                      ? "bg-shop-orange text-white"
                      : "text-slate-100 hover:bg-white/10"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
        </nav>
        <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-200 hover:bg-white/10 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-b border-shop-line bg-white px-4 py-4 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link to="/admin/dashboard" className="text-lg font-extrabold text-shop-navy">
              ShopKart <span className="text-shop-orange">Admin</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="min-h-10 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
          <nav aria-label="Admin navigation" className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/admin/dashboard"}
                className={({ isActive }) =>
                  `inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                    isActive ? "bg-shop-navy text-white" : "bg-shop-canvas text-slate-700"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        {logoutError && (
          <p role="alert" className="px-4 py-3 text-sm text-red-700">
            {logoutError}
          </p>
        )}
        <GsapRoute>
          <Outlet />
        </GsapRoute>
      </div>
    </div>
  );
}
