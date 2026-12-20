import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { useAuth } from "../../hooks/useAuth.js";

export default function SellerRegister() {
  const { user, loading } = useAuth();
  const [businessName, setBusinessName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submitApplication = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await api.post("/auth/seller-application", {
        businessName: businessName.trim(),
      });
      setMessage(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to submit your seller application."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <main className="flex min-h-[50vh] items-center justify-center bg-shop-canvas p-8 text-center text-slate-600">Checking your account...</main>;
  }

  if (!user) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-shop-canvas px-4 py-10">
        <section className="w-full max-w-xl rounded-3xl border border-shop-line bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-extrabold text-shop-navy">Apply to become a seller</h1>
        <p className="mt-3">Sign in to your customer account to submit an application.</p>
        <Link className="mt-4 inline-block font-semibold text-shop-orange" to="/login">
          Sign in
        </Link>
        </section>
      </main>
    );
  }

  if (user.role !== "customer") {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-shop-canvas px-4 py-10">
        <section className="w-full max-w-xl rounded-3xl border border-shop-line bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-extrabold text-shop-navy">Seller application</h1>
        <p className="mt-3">
          {user.role === "seller"
            ? "Your seller account is approved."
            : "Admin accounts cannot submit seller applications."}
        </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-[70vh] bg-shop-canvas px-4 py-10">
      <section className="mx-auto max-w-xl rounded-3xl border border-shop-line bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">ShopKart marketplace</p>
        <h1 className="mt-2 text-2xl font-extrabold text-shop-navy">Apply to become a seller</h1>
        <p className="mt-2 text-sm text-slate-600">
          Seller permissions are enabled only after admin approval.
        </p>
        {error && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 rounded bg-green-50 p-3 text-green-800">{message}</p>}
        {user.sellerApplicationStatus === "pending" && !message ? (
          <p className="mt-5 rounded bg-amber-50 p-3 text-amber-900">
            Your application is awaiting admin review.
          </p>
        ) : (
          <form onSubmit={submitApplication} className="mt-6 space-y-4">
            <label htmlFor="business-name" className="block text-sm font-medium text-slate-700">
              Business name
            </label>
            <input
              id="business-name"
              type="text"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              maxLength={100}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 focus:border-shop-orange focus:outline-none focus:ring-2 focus:ring-orange-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-shop-navy px-4 py-3 font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Submitting..." : "Submit for approval"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
