
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  PackageCheck,
  ShieldCheck,
  CreditCard,
  QrCode,
  Wallet,
  ShoppingBag,
} from "lucide-react";
import api from "../../api/axios";
import { useCart } from "../../hooks/useCart";

function createCheckoutRequestId() {
  if (window.crypto.randomUUID) return window.crypto.randomUUID();

  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10).join(""),
  ].join("-");
}

export default function Checkout() {
  const navigate = useNavigate();
  const checkoutRequestId = useRef("");

  const {
    cart,
    totalItems,
    subtotal,
    clearCart,
  } = useCart();

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "Madhya Pradesh",
    pincode: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressLoadError, setAddressLoadError] = useState("");

  useEffect(() => {
    let active = true;

    api
      .get("/account")
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load saved addresses.");
        }

        if (active) {
          const addresses = response.data.user.addresses || [];
          setSavedAddresses(addresses);
          const defaultAddress = addresses.find((address) => address.isDefault);
          if (defaultAddress) {
            setSelectedAddressId(defaultAddress._id);
            setForm({
              fullName: defaultAddress.fullName,
              phone: defaultAddress.phone,
              address: defaultAddress.address,
              city: defaultAddress.city,
              state: defaultAddress.state,
              pincode: defaultAddress.pincode,
            });
          }
        }
      })
      .catch((requestError) => {
        if (active) {
          setAddressLoadError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Saved addresses could not be loaded."
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setSelectedAddressId("");

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function selectSavedAddress(event) {
    const addressId = event.target.value;
    setSelectedAddressId(addressId);
    const address = savedAddresses.find((item) => item._id === addressId);
    if (!address) return;

    setForm({
      fullName: address.fullName,
      phone: address.phone,
      address: address.address,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (isSubmitting) return;

    if (cart.length === 0) {
      setError("Your cart is empty. Add products before checkout.");
      return;
    }

    if (
      !form.fullName.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.state.trim()
    ) {
      setError("Please fill in all delivery details.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (!/^\d{6}$/.test(form.pincode.trim())) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (!checkoutRequestId.current) {
        checkoutRequestId.current = createCheckoutRequestId();
      }
      const orderPayload = {
        ...form,
        items: cart.map(({ id, quantity }) => ({ id, quantity })),
        paymentMethod,
      };
      const requestOptions = {
        headers: { "Idempotency-Key": checkoutRequestId.current },
      };

      if (paymentMethod === "cod") {
        const response = await api.post("/orders", orderPayload, requestOptions);

        if (!response.data.success || !response.data.order) {
          throw new Error(response.data.message || "Unable to place order.");
        }

        localStorage.setItem(
          "shopkart-last-order",
          JSON.stringify(response.data.order)
        );
        clearCart();
        navigate("/orders");
      } else {
        const response = await api.post(
          "/orders/upi/order",
          orderPayload,
          requestOptions
        );
        const order = response.data.order;
        if (!response.data.success || !order?._id) {
          throw new Error(
            response.data.message || "Unable to create the UPI order."
          );
        }
        localStorage.setItem("shopkart-last-order", JSON.stringify(order));
        clearCart();
        navigate(`/orders/${order._id}`);
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          error.message ||
          "Unable to place order. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <main className="min-h-[70vh] bg-shop-canvas px-4 py-16 dark:bg-slate-950">
        <div className="mx-auto max-w-lg rounded-2xl border border-shop-line bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ShoppingBag className="mx-auto mb-4 h-12 w-12 text-slate-400" />

          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Your cart is empty
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Add some products before proceeding to checkout.
          </p>

          <Link
            to="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-shop-navy px-5 py-3 font-semibold text-white transition hover:bg-[#203d5d]"
          >
            Browse Products
            <ArrowRight size={18} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-slate-950 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <Link
          to="/cart"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-shop-orange dark:text-slate-300"
        >
          <ArrowLeft size={17} />
          Back to Cart
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Checkout
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Enter your delivery details and place your order.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <section data-gsap-item className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-orange-50 p-3 text-shop-orange dark:bg-indigo-950 dark:text-indigo-300">
                    <MapPin size={22} />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      Delivery Address
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Where should we deliver your order?
                    </p>
                  </div>
                </div>

                {addressLoadError && (
                  <p role="alert" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    {addressLoadError}
                  </p>
                )}
                {savedAddresses.length > 0 && (
                  <label className="mb-5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Use a saved address
                    <select
                      value={selectedAddressId}
                      onChange={selectSavedAddress}
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Enter a different address</option>
                      {savedAddresses.map((address) => (
                        <option key={address._id} value={address._id}>
                          {address.label} — {address.address}, {address.city}
                          {address.isDefault ? " (Default)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="fullName"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Full Name
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={handleChange}
                      required
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={10}
                      value={form.phone}
                      onChange={handleChange}
                      required
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pincode"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      PIN Code
                    </label>
                    <input
                      id="pincode"
                      name="pincode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      value={form.pincode}
                      onChange={handleChange}
                      required
                      placeholder="6-digit PIN code"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="address"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      House No. / Street Address
                    </label>
                    <textarea
                      id="address"
                      name="address"
                      autoComplete="street-address"
                      rows={3}
                      value={form.address}
                      onChange={handleChange}
                      required
                      placeholder="House number, street, area or landmark"
                      className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="city"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      City
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      value={form.city}
                      onChange={handleChange}
                      required
                      placeholder="Enter your city"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="state"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      State
                    </label>
                    <input
                      id="state"
                      name="state"
                      type="text"
                      autoComplete="address-level1"
                      value={form.state}
                      onChange={handleChange}
                      required
                      placeholder="Enter your state"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-indigo-950"
                    />
                  </div>
                </div>
              </section>

              <section data-gsap-item className="rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <CreditCard size={22} />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      Payment Method
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Choose how you want to pay.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-shop-orange dark:border-slate-700">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === "cod"}
                      onChange={(event) =>
                        setPaymentMethod(event.target.value)
                      }
                      className="mt-1 h-4 w-4 accent-shop-orange"
                    />

                    <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

                    <span>
                      <span className="block font-semibold text-slate-900 dark:text-white">
                        Cash on Delivery
                      </span>
                      <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                        Pay when your order arrives.
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-shop-orange dark:border-slate-700">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="upi_qr"
                      checked={paymentMethod === "upi_qr"}
                      onChange={(event) =>
                        setPaymentMethod(event.target.value)
                      }
                      className="mt-1 h-4 w-4 accent-shop-orange"
                    />

                    <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-shop-orange" />

                    <span>
                      <span className="block font-semibold text-slate-900 dark:text-white">
                        Online Payment (UPI QR)
                      </span>
                      <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                        Scan the ShopKart QR code and submit your transaction reference for admin verification.
                      </span>
                    </span>
                  </label>
                </div>
              </section>
            </div>

            <aside data-gsap-item className="h-fit rounded-2xl border border-shop-line bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Order Summary
              </h2>

              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                  <span>Items ({totalItems})</span>
                  <span>{totalItems} item(s)</span>
                </div>

                <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>

                <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                  <span>Delivery</span>
                  <span className="font-semibold text-emerald-600">
                    Free
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-200 pt-4 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Estimated Total
                    </span>
                    <span className="text-2xl font-bold text-shop-navy">
                      ₹{subtotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
                <div className="flex items-start gap-3">
                  <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Order totals are calculated from current product records on the server.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-shop-orange" />
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    UPI orders remain unconfirmed until an administrator verifies the transaction against merchant records.
                  </p>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-shop-navy px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? paymentMethod === "cod"
                    ? "Placing Order..."
                    : "Creating UPI Order..."
                  : paymentMethod === "cod"
                    ? "Place COD Order"
                    : "Continue to UPI QR"}

                {!isSubmitting && <ArrowRight size={18} />}
              </button>

              <p className="mt-4 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">
                By placing your order, you confirm that your delivery details are correct.
              </p>
            </aside>
          </div>
        </form>
      </div>
    </main>
  );
}
