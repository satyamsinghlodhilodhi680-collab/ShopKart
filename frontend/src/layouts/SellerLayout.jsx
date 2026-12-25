import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, ShoppingBag, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth.js";
import GsapRoute from "../components/GsapRoute.jsx";
import useGsapSidebar from "../hooks/useGsapSidebar.js";

const links = [
  { to: "/seller/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/seller/products", label: "My Products", icon: Package },
  { to: "/seller/orders", label: "Orders", icon: ShoppingBag },
  { to: "/seller/profile", label: "Profile", icon: UserRound },
];

export default function SellerLayout() {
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
      navigate("/login", { replace: true });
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
      <aside ref={sidebarRef} className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-shop-line bg-white p-5 lg:flex">
        <Link to="/seller/dashboard" className="mb-8 block">
          <p className="text-xl font-extrabold tracking-tight text-shop-navy">
            ShopKart <span className="text-shop-orange">Seller</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Manage your store</p>
        </Link>
        <nav aria-label="Seller navigation" className="flex flex-1 flex-col gap-2">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-shop-navy text-white"
                      : "text-slate-700 hover:bg-orange-50 hover:text-shop-navy"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
        </nav>
        <NavLink
          to="/seller/products/add"
          className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-shop-orange px-3 py-2 text-sm font-bold text-white hover:bg-orange-600"
        >
          <Package className="h-4 w-4" />
          Add New Product
        </NavLink>
        <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
            >
              {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-b border-shop-line bg-white px-4 py-4 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link to="/seller/dashboard" className="text-lg font-extrabold text-shop-navy">
              ShopKart <span className="text-shop-orange">Seller</span>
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
          <nav aria-label="Seller navigation" className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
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
            <NavLink
              to="/seller/products/add"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-shop-orange px-3 py-2 text-sm font-bold text-white"
            >
              <Package className="h-4 w-4" />
              Add product
            </NavLink>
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
