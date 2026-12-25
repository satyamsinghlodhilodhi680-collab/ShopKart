import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/axios";
import FirebaseGoogleSignInButton from "../../components/FirebaseGoogleSignInButton.jsx";
import { useAuth } from "../../hooks/useAuth.js";

const emptyAddress = {
  label: "Home",
  fullName: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  isDefault: false,
};

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100";

export default function Profile() {
  const navigate = useNavigate();
  const { checkAuth } = useAuth();
  const [account, setAccount] = useState(null);
  const [profileForm, setProfileForm] = useState({ name: "", phone: "" });
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [deletingAddress, setDeletingAddress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackedProducts, setTrackedProducts] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(true);
  const [trackingError, setTrackingError] = useState("");

  async function handleGoogleLink(idToken) {
    setError("");
    setNotice("");
    try {
      const response = await api.post("/auth/firebase/google/link", { idToken });
      setNotice(response.data.message || "Google identity linked.");
      await checkAuth();
      if (response.data.user?.role === "admin") {
        navigate("/admin/dashboard", { replace: true });
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Google identity could not be linked."
      );
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get("/price-tracking/tracked")
      .then((response) => {
        if (active && response.data.success) {
          setTrackedProducts(response.data.trackedProducts || []);
        }
      })
      .catch((requestError) => {
        if (active) {
          setTrackingError(
            requestError.response?.data?.message ||
              "Tracked prices could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setTrackingLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function stopTracking(productId) {
    setTrackingError("");
    try {
      const response = await api.delete(`/price-tracking/${productId}`);
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to stop tracking.");
      }
      setTrackedProducts((current) =>
        current.filter((entry) => entry.product._id !== productId)
      );
    } catch (requestError) {
      setTrackingError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Price tracking could not be removed."
      );
    }
  }

  useEffect(() => {
    let active = true;

    api
      .get("/account")
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load account.");
        }
        if (active) {
          setAccount(response.data.user);
          setProfileForm({
            name: response.data.user.name || "",
            phone: response.data.user.phone || "",
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Your account could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setNotice("");

    try {
      const response = await api.patch("/account/profile", profileForm);
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to update profile.");
      }
      setAccount((current) => ({ ...current, ...response.data.user }));
      setProfileForm({
        name: response.data.user.name,
        phone: response.data.user.phone || "",
      });
      setNotice("Profile updated.");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Your profile could not be updated."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddressSubmit(event) {
    event.preventDefault();
    setSavingAddress(true);
    setError("");
    setNotice("");

    try {
      const response = await api.post("/account/addresses", addressForm);
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to save address.");
      }
      setAccount((current) => ({
        ...current,
        addresses: [
          ...(current.addresses || []).map((address) => ({
            ...address,
            ...(response.data.address.isDefault && { isDefault: false }),
          })),
          response.data.address,
        ],
      }));
      setAddressForm(emptyAddress);
      setNotice("Delivery address saved.");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Your address could not be saved."
      );
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleAddressDelete(addressId) {
    setDeletingAddress(addressId);
    setError("");
    setNotice("");

    try {
      const response = await api.delete(`/account/addresses/${addressId}`);
      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to delete address.");
      }

      setAccount((current) => {
        const addresses = current.addresses.filter(
          (address) => address._id !== addressId
        );
        if (addresses.length && !addresses.some((address) => address.isDefault)) {
          addresses[0] = { ...addresses[0], isDefault: true };
        }
        return { ...current, addresses };
      });
      setNotice("Address deleted.");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Your address could not be deleted."
      );
    } finally {
      setDeletingAddress("");
    }
  }

  const name = account?.name?.trim() || "ShopKart customer";
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="mx-auto min-h-screen max-w-5xl bg-shop-canvas px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
          Account
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-shop-navy">
          My Profile
        </h1>
        <p className="mt-2 text-slate-600">
          Manage your account details and saved delivery addresses.
        </p>
      </header>

      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white py-12 text-center text-slate-500">
          Loading your account...
        </p>
      ) : account ? (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
            <div className="flex items-center gap-4 bg-shop-navy p-6 text-white sm:p-8">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-shop-orange text-xl font-extrabold text-white"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">{name}</h2>
                <p className="mt-1 text-sm capitalize text-slate-300">
                  {account.role} account
                </p>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="p-6 sm:p-8">
              <h2 className="text-lg font-bold text-slate-900">Account details</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Full name
                  <input
                    className={inputClass}
                    value={profileForm.name}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    maxLength={100}
                    required
                    autoComplete="name"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Email address
                  <input className={inputClass} value={account.email} readOnly />
                  <span className="mt-1 block text-xs text-slate-500">
                    Email changes are not available here.
                  </span>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Phone number
                  <input
                    className={inputClass}
                    type="tel"
                    inputMode="numeric"
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                    value={profileForm.phone}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        phone: event.target.value.replace(/\D/g, "").slice(0, 10),
                      }))
                    }
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="mt-6 rounded-xl bg-shop-navy px-5 py-2.5 font-semibold text-white hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save profile"}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-shop-line bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">Sign-in methods</h2>
            <p className="mt-1 text-sm text-slate-600">
              Link a verified Google identity to this signed-in account. The Google email must match your account email.
            </p>
            <FirebaseGoogleSignInButton onCredential={handleGoogleLink} />
          </section>

          <section className="rounded-2xl border border-shop-line bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">Saved addresses</h2>
            <p className="mt-1 text-sm text-slate-500">
              You can save up to 10 delivery addresses.
            </p>

            {account.addresses?.length ? (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {account.addresses.map((address) => (
                  <li
                    key={address._id}
                    data-gsap-item
                    className="rounded-xl border border-shop-line p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900">
                            {address.label}
                          </h3>
                          {address.isDefault && (
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-medium text-slate-800">
                          {address.fullName}
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                          {address.address}, {address.city}, {address.state}{" "}
                          {address.pincode}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {address.phone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddressDelete(address._id)}
                        disabled={deletingAddress === address._id}
                        className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                      >
                        {deletingAddress === address._id ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                You have not saved a delivery address yet.
              </p>
            )}

            {(account.addresses?.length || 0) < 10 && (
              <form
                onSubmit={handleAddressSubmit}
                className="mt-7 border-t border-slate-100 pt-6"
              >
                <h3 className="font-bold text-slate-900">Add an address</h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Label
                    <select
                      className={inputClass}
                      value={addressForm.label}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          label: event.target.value,
                        }))
                      }
                    >
                      <option>Home</option>
                      <option>Work</option>
                      <option>Other</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Recipient name
                    <input
                      className={inputClass}
                      maxLength={100}
                      autoComplete="name"
                      required
                      value={addressForm.fullName}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          fullName: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Phone number
                    <input
                      className={inputClass}
                      type="tel"
                      inputMode="numeric"
                      pattern="[6-9][0-9]{9}"
                      maxLength={10}
                      autoComplete="tel"
                      required
                      value={addressForm.phone}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          phone: event.target.value.replace(/\D/g, "").slice(0, 10),
                        }))
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Pincode
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      autoComplete="postal-code"
                      required
                      value={addressForm.pincode}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          pincode: event.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                    Street address
                    <textarea
                      className={inputClass}
                      maxLength={250}
                      autoComplete="street-address"
                      required
                      rows={2}
                      value={addressForm.address}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          address: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    City
                    <input
                      className={inputClass}
                      maxLength={100}
                      autoComplete="address-level2"
                      required
                      value={addressForm.city}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          city: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    State
                    <input
                      className={inputClass}
                      maxLength={100}
                      autoComplete="address-level1"
                      required
                      value={addressForm.state}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          state: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={addressForm.isDefault}
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        isDefault: event.target.checked,
                      }))
                    }
                    className="accent-shop-orange"
                  />
                  Make this my default address
                </label>
                <button
                  type="submit"
                  disabled={savingAddress}
                  className="mt-5 rounded-xl bg-shop-navy px-5 py-2.5 font-bold text-white hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingAddress ? "Saving..." : "Save address"}
                </button>
              </form>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">Tracked prices</h2>
            <p className="mt-1 text-sm text-slate-500">
              Price alerts reflect ShopKart&apos;s recorded current price; external seller prices are not included.
            </p>
            {trackingError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {trackingError}
              </p>
            )}
            {trackingLoading ? (
              <p className="mt-4 text-sm text-slate-500">Loading tracked products...</p>
            ) : trackedProducts.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {trackedProducts.map((entry) => (
                  <li
                    key={entry.product._id}
                    data-gsap-item
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/products/${entry.product._id}`}
                        className="font-semibold text-slate-900 hover:text-amber-700"
                      >
                        {entry.product.name}
                      </Link>
                      <p className="mt-1 text-sm text-slate-600">
                        Current price ₹{Number(entry.product.price).toLocaleString("en-IN")}
                        {entry.targetPrice !== null &&
                          entry.targetPrice !== undefined &&
                          ` · Target ₹${Number(entry.targetPrice).toLocaleString("en-IN")}`}
                      </p>
                      {entry.isTargetReached && (
                        <p role="status" className="mt-1 text-sm font-semibold text-green-700">
                          Target reached at the current recorded price.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => stopTracking(entry.product._id)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Stop tracking
                    </button>
                  </li>
                ))}
              </ul>
            ) : !trackingError ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                You are not tracking any product prices.
              </p>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
