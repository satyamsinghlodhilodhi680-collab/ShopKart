
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import FirebaseGoogleSignInButton from "../../components/FirebaseGoogleSignInButton.jsx";

export default function AdminLogin() {
  const navigate = useNavigate();
  const { login, loginWithFirebase, logout } = useAuth();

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

      if (response.user?.role !== "admin") {
        await logout();
        setError("Access denied. Admin account required.");
        return;
      }

      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Admin login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setError("");
    try {
      const response = await loginWithFirebase(idToken);
      if (response.user?.role !== "admin") {
        await logout();
        setError("Access denied. Admin account required.");
        return;
      }
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Google login failed. Please try again."
      );
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-shop-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-shop-line bg-white p-6 shadow-[0_20px_60px_rgba(20,40,63,0.10)] sm:p-8">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-shop-navy text-xl font-black text-white">S</div>
        <h1 className="text-center text-3xl font-extrabold tracking-tight text-shop-navy">
          Admin Login
        </h1>

        <p className="mb-8 mt-2 text-center text-sm text-slate-500">
          Sign in to manage ShopKart.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100"
              placeholder="admin@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100"
                placeholder="Enter admin password"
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
            {loading ? "Signing in..." : "Login as Admin"}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-2">
          <p className="text-center text-sm text-slate-500">Or use verified Google sign-in</p>
          <FirebaseGoogleSignInButton onCredential={handleGoogleCredential} />
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          Not an admin?{" "}
          <Link to="/login" className="font-semibold text-shop-orange hover:underline">
            Customer login
          </Link>
        </p>
      </div>
    </main>
  );
}
