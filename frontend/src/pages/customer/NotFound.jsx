
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center bg-shop-canvas px-4 text-center">
      <h1 className="text-8xl font-extrabold text-shop-orange">
        404
      </h1>

      <h2 className="mt-4 text-2xl font-bold text-slate-900">
        Page Not Found
      </h2>

      <p className="mt-3 max-w-md text-slate-600">
        Sorry! The page you are looking for does not exist
        or may have been moved.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white transition hover:bg-[#203d5d]"
        >
          Go to Home
        </Link>

        <Link
          to="/products"
          className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Browse Products
        </Link>
      </div>
    </main>
  );
}
