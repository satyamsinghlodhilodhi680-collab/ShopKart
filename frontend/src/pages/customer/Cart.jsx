
import { Link } from "react-router-dom";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCart } from "../../hooks/useCart";
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ArrowLeft,
  ShoppingCart,
} from "lucide-react";



export default function Cart() {
  const pageRef = useRef(null);
  const itemRefs = useRef(new Map());
  const {
    cart,
    updateQuantity,
    removeItem,
    totalItems,
    subtotal,
  } = useCart();

  const { contextSafe } = useGSAP({ scope: pageRef });
  const animateQuantity = (id) => {
    contextSafe(() => {
      const quantity = itemRefs.current.get(id)?.querySelector("[data-cart-quantity]");
      if (!quantity || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(quantity, { scale: 0.88 }, { scale: 1, duration: 0.24, ease: "power2.out", overwrite: "auto" });
    })();
  };
  const removeWithAnimation = (id) => {
    contextSafe(() => {
      const item = itemRefs.current.get(id);
      if (!item || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        removeItem(id);
        return;
      }
      gsap.to(item, {
        autoAlpha: 0,
        y: -8,
        duration: 0.18,
        ease: "power2.in",
        onComplete: () => removeItem(id),
      });
    })();
  };

  return (
    <main ref={pageRef} className="min-h-screen bg-shop-canvas">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
            ShopKart
          </p>

          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">
            Your Shopping Cart
          </h1>

          <p className="mt-2 text-slate-500">
            {totalItems} {totalItems === 1 ? "item" : "items"} in your cart
          </p>
        </div>

        {cart.length === 0 ? (
          <section className="rounded-3xl border border-shop-line bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-50">
              <ShoppingCart className="h-10 w-10 text-shop-orange" />
            </div>

            <h2 className="mt-6 text-2xl font-bold text-slate-900">
              Your cart is empty
            </h2>

            <p className="mt-2 text-slate-500">
              Explore our products and add something you love.
            </p>

            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-shop-orange px-6 py-3 font-bold text-white transition hover:bg-orange-600"
            >
              <ShoppingBag className="h-5 w-5" />
              Explore Products
            </Link>
          </section>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
            <section className="space-y-4">
              {cart.map((item) => (
                <article
                  key={item.id}
                  ref={(element) => {
                    if (element) itemRefs.current.set(item.id, element);
                    else itemRefs.current.delete(item.id);
                  }}
                  data-gsap-item
                  className="flex flex-col gap-5 rounded-2xl border border-shop-line bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name || "Product"}
                        className="h-full w-full object-contain p-2"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <ShoppingBag className="h-10 w-10 text-slate-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {item.category || "Product"}
                    </p>

                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {item.name || "Untitled Product"}
                    </h2>

                    <p className="mt-2 font-extrabold text-slate-900">
                      ₹{Number(item.price || 0).toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          updateQuantity(item.id, -1);
                          animateQuantity(item.id);
                        }}
                        disabled={Number(item.quantity || 1) <= 1}
                        aria-label="Decrease quantity"
                        className="p-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <span data-cart-quantity className="min-w-9 text-center font-bold">
                        {Number(item.quantity || 1)}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          updateQuantity(item.id, 1);
                          animateQuantity(item.id);
                        }}
                        disabled={Number(item.quantity || 1) >= 10}
                        aria-label="Increase quantity"
                        className="p-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeWithAnimation(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </button>
                  </div>

                  <p className="text-right font-extrabold text-slate-900 sm:min-w-24">
                    ₹
                    {(
                      Number(item.price || 0) *
                      Number(item.quantity || 1)
                    ).toLocaleString("en-IN")}
                  </p>
                </article>
              ))}

              <Link
                to="/products"
                className="inline-flex items-center gap-2 py-3 text-sm font-semibold text-slate-600 hover:text-amber-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Continue Shopping
              </Link>
            </section>

            <aside className="rounded-2xl border border-shop-line bg-white p-6 shadow-sm lg:sticky lg:top-36">
              <h2 className="text-xl font-extrabold text-shop-navy">
                Order Summary
              </h2>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex justify-between gap-4 text-slate-600">
                  <span>Items ({totalItems})</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>

                <div className="flex justify-between gap-4 text-slate-600">
                  <span>Delivery</span>
                  <span className="font-semibold text-green-600">
                    Calculated at checkout
                  </span>
                </div>

                <div className="border-t border-shop-line pt-4">
                  <div className="flex justify-between gap-4 text-base font-extrabold text-shop-navy">
                    <span>Subtotal</span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>

              <Link
                to="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-shop-navy px-5 py-4 font-bold text-white transition hover:bg-[#203d5d]"
              >
                Proceed to Checkout
                <ArrowRight className="h-5 w-5" />
              </Link>

              <p className="mt-4 text-center text-xs leading-5 text-slate-500">
                Delivery charges and available payment methods will be shown
                at checkout.
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
