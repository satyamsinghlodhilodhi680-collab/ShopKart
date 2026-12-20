import { useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LogIn, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { ShoppingActionContext } from "./shoppingActionContext.js";

export { ShoppingActionContext } from "./shoppingActionContext.js";

export function ShoppingActionProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState("continue shopping");

  const requireCustomer = useCallback(
    (requestedAction = "continue shopping") => {
      if (user?.role === "customer") return true;
      setAction(requestedAction);
      setOpen(true);
      return false;
    },
    [user]
  );

  const continueToLogin = useCallback((focusGoogle = false) => {
    setOpen(false);
    navigate("/login", {
      state: { from: location, focusGoogle },
    });
  }, [location, navigate]);

  const value = useMemo(() => ({ requireCustomer }), [requireCustomer]);

  return (
    <ShoppingActionContext.Provider value={value}>
      {children}
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-end bg-slate-950/45 p-4 backdrop-blur-[2px] sm:items-center sm:justify-center"
          role="presentation"
          onMouseDown={() => setOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-required-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-shop-orange">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-shop-navy">
                <X className="h-5 w-5" />
              </button>
            </div>
            <h2 id="login-required-title" className="mt-5 text-2xl font-extrabold tracking-tight text-shop-navy">
              Sign in to {action}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Please log in or create an account to continue shopping. Your place in the catalog will be kept for you.
            </p>
            <div className="mt-6 grid gap-3">
              <button type="button" onClick={() => continueToLogin(true)} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-shop-line px-4 py-3 text-sm font-bold text-shop-navy transition hover:border-shop-navy hover:bg-slate-50">
                Continue with Google
              </button>
              <button type="button" onClick={() => continueToLogin(false)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-shop-navy px-4 py-3 text-sm font-bold text-white transition hover:bg-[#203d5d]">
                <LogIn className="h-4 w-4" /> Login with email and password
              </button>
            </div>
          </section>
        </div>
      )}
    </ShoppingActionContext.Provider>
  );
}
