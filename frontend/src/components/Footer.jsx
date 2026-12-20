import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  HeartHandshake,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";

const linkClass = "text-sm text-slate-300 transition hover:text-white";

export default function Footer() {
  return (
    <footer className="mt-16 bg-shop-navy text-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8 lg:py-16">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-shop-orange">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <span className="text-2xl font-black tracking-tight">
              shopkart<span className="text-shop-orange">.</span>
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
            A thoughtful place to discover products from the ShopKart marketplace.
            Browse the live catalog and shop with confidence.
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-white">
            Shop
          </h2>
          <ul className="space-y-3">
            <li><Link to="/products" className={linkClass}>All products</Link></li>
            <li><Link to="/cart" className={linkClass}>Shopping cart</Link></li>
            <li><Link to="/wishlist" className={linkClass}>Wishlist</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-white">
            Your account
          </h2>
          <ul className="space-y-3">
            <li><Link to="/login" className={linkClass}>Sign in</Link></li>
            <li><Link to="/register" className={linkClass}>Create account</Link></li>
            <li><Link to="/orders" className={linkClass}>Order history</Link></li>
            <li><Link to="/profile" className={linkClass}>Profile & addresses</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-white">
            Marketplace
          </h2>
          <ul className="space-y-3">
            <li>
              <Link to="/seller/register" className={`${linkClass} inline-flex items-center gap-1`}>
                Apply to sell <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <PackageCheck className="h-5 w-5 shrink-0 text-shop-orange" />
            Browse products from live catalog listings
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <ShieldCheck className="h-5 w-5 shrink-0 text-shop-orange" />
            Secure account and checkout flows
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <HeartHandshake className="h-5 w-5 shrink-0 text-shop-orange" />
            Customer, seller and marketplace tools
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} ShopKart. All rights reserved.
      </div>
    </footer>
  );
}
