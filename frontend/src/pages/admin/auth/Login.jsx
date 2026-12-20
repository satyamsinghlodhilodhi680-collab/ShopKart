
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

import { useAuth } from "../../../hooks/useAuth.js";
import FirebaseGoogleSignInButton from "../../../components/FirebaseGoogleSignInButton.jsx";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginWithFirebase } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await login({
        email: email.trim(),
        password,
      });

      if (response.success) {
        const rolePath = {
          admin: "/admin/dashboard",
          seller: "/seller/dashboard",
          customer: "/",
        };
        const requestedLocation = location.state?.from;
        const requestedPath = requestedLocation?.pathname;
        const destination =
          requestedPath &&
          ((response.user.role === "seller" && requestedPath.startsWith("/seller/")) ||
            (response.user.role === "admin" && requestedPath.startsWith("/admin/")) ||
            (response.user.role === "customer" &&
              !requestedPath.startsWith("/seller/") &&
              !requestedPath.startsWith("/admin/")))
            ? `${requestedPath}${requestedLocation.search || ""}${requestedLocation.hash || ""}`
            : rolePath[response.user.role] || "/";

        navigate(destination, { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setError("");
    try {
      const response = await loginWithFirebase(idToken);
      const rolePath = {
        admin: "/admin/dashboard",
        seller: "/seller/dashboard",
        customer: "/",
      };
      const requestedLocation = location.state?.from;
      const requestedPath = requestedLocation?.pathname;
      const destination = requestedPath && response.user.role === "customer" && !requestedPath.startsWith("/seller/") && !requestedPath.startsWith("/admin/")
        ? `${requestedPath}${requestedLocation.search || ""}${requestedLocation.hash || ""}`
        : rolePath[response.user.role] || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Google login failed. Please try again."
      );
    }
  };

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-shop-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-shop-line bg-white p-6 shadow-[0_20px_60px_rgba(20,40,63,0.10)] sm:p-8">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-shop-navy text-xl font-black text-white">S</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-shop-navy">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Login to access your ShopKart account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="customer@example.com"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-shop-navy"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <div className="mt-2 text-right">
              <Link to="/forgot-password" className="text-sm font-semibold text-shop-orange hover:underline">
                Forgot password?
              </Link>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-shop-navy px-4 py-3 font-semibold text-white transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <div className="mt-6 border-t border-gray-200 pt-2">
          <p className="text-center text-sm text-gray-500">Or continue with</p>
          <FirebaseGoogleSignInButton onCredential={handleGoogleCredential} />
        </div>

        <p className="mt-6 text-center text-sm text-gray-600">
          New to ShopKart?{" "}
          <Link
            to="/register"
            className="font-semibold text-shop-orange hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
