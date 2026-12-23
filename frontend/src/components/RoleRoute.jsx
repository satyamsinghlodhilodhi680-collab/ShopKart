
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";

export default function RoleRoute({ allowedRoles }) {
  const { user, loading, authError, checkAuth } = useAuth();
  const location = useLocation();
  const roleHomes = {
    customer: "/",
    seller: "/seller/dashboard",
    admin: "/admin/dashboard",
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-lg font-medium text-gray-600">
          Checking permissions...
        </p>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p role="alert" className="text-sm font-medium text-red-700">
          {authError}
        </p>
        <button
          type="button"
          onClick={checkAuth}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const hasAllowedRole =
    allowedRoles.includes(user.role) &&
    (user.role !== "seller" || user.sellerApplicationStatus === "approved");

  if (!hasAllowedRole) {
    const destination =
      user.role === "seller" && user.sellerApplicationStatus !== "approved"
        ? "/"
        : roleHomes[user.role] || "/";
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
