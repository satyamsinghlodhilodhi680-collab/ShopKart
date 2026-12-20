import { Building2, LoaderCircle, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";

export default function SellerProfile() {
  const { user: account, loading } = useAuth();

  return (
    <main className="min-h-screen bg-shop-canvas p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">Seller workspace</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">Store profile</h1>
          <p className="mt-2 text-sm text-slate-600">Account and application details associated with your seller access.</p>
        </header>

        {loading ? (
          <div role="status" className="flex min-h-48 items-center justify-center gap-3 rounded-2xl border border-shop-line bg-white text-slate-600">
            <LoaderCircle className="h-5 w-5 animate-spin" /> Loading account...
          </div>
        ) : account ? (
          <div className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
            <div className="flex items-center gap-4 bg-shop-navy p-6 text-white sm:p-8">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-shop-orange">
                <Building2 className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">{account.name || "Seller account"}</h2>
                <p className="mt-1 text-sm text-slate-300">Seller workspace profile</p>
              </div>
            </div>

            <dl className="grid gap-4 p-5 sm:grid-cols-2 sm:p-8">
              <div className="rounded-xl border border-shop-line p-4">
                <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <UserRound className="h-4 w-4 text-shop-orange" /> Account name
                </dt>
                <dd className="mt-2 break-words font-semibold text-shop-navy">{account.name || "Not provided"}</dd>
              </div>
              <div className="rounded-xl border border-shop-line p-4">
                <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Mail className="h-4 w-4 text-shop-orange" /> Email
                </dt>
                <dd className="mt-2 break-all font-semibold text-shop-navy">{account.email || "Not provided"}</dd>
              </div>
              <div className="rounded-xl border border-shop-line p-4">
                <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-shop-orange" /> Seller status
                </dt>
                <dd className="mt-2 font-semibold capitalize text-shop-navy">
                  {account.role === "seller" ? "Approved seller" : account.sellerApplicationStatus || account.role || "Unavailable"}
                </dd>
              </div>
            </dl>
            <p className="border-t border-shop-line bg-shop-canvas px-5 py-4 text-sm text-slate-600 sm:px-8">
              Seller access is controlled by marketplace approval. The existing profile endpoint is customer-only, so this page displays only seller identity and approval fields provided by the authenticated session.
            </p>
          </div>
        ) : null}
      </div>
    </main>
  );
}
