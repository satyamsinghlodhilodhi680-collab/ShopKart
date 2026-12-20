import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export default function ResetPassword() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-shop-canvas px-4 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-shop-line bg-white p-7 text-center shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-shop-orange">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold text-shop-navy">Reset link unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          ShopKart does not currently have a password reset service configured. This link cannot change your password.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white hover:bg-[#203d5d]"
        >
          Return to login
        </Link>
      </section>
    </main>
  );
}
