import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";

export default function Sellers() {
  const [sellers, setSellers] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [reviewingId, setReviewingId] = useState("");

  useEffect(() => {
    const fetchSellers = async () => {
      try {
        const [usersResponse, applicationsResponse] = await Promise.all([
          api.get("/admin/users"),
          api.get("/admin/seller-applications"),
        ]);
        const allUsers = usersResponse.data.users || [];

        setSellers(allUsers.filter((user) => user.role === "seller"));
        setApplications(applicationsResponse.data.applications || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Failed to load sellers."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSellers();
  }, []);

  const reviewApplication = async (userId, status) => {
    setReviewingId(userId);
    setError("");
    try {
      const response = await api.patch(`/admin/seller-applications/${userId}`, {
        status,
      });
      setApplications((current) => current.filter((application) => application._id !== userId));
      if (status === "approved") {
        setSellers((current) => [...current, response.data.user]);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update seller application.");
    } finally {
      setReviewingId("");
    }
  };

  const filteredSellers = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return sellers.filter(
      (seller) =>
        (seller.name || "").toLowerCase().includes(searchText) ||
        (seller.email || "").toLowerCase().includes(searchText)
    );
  }, [sellers, search]);

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 rounded-3xl bg-shop-navy p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-shop-orange">
            ShopKart Administration
          </p>

          <h1 className="mt-3 text-3xl font-extrabold">
            Sellers Management
          </h1>

          <p className="mt-3 text-slate-300">
            View and search registered marketplace sellers.
          </p>
        </div>

        <section className="mb-8 overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
          <div className="border-b border-slate-200 p-6">
            <h2 className="text-xl font-bold text-slate-900">Pending applications</h2>
            <p className="mt-1 text-sm text-slate-500">
              {applications.length} seller application{applications.length === 1 ? "" : "s"} awaiting review
            </p>
          </div>
          {applications.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No pending applications.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {applications.map((application) => (
                <div
                  key={application._id}
                  data-gsap-item
                  className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {application.sellerApplication?.businessName || "Business name not provided"}
                    </p>
                    <p className="text-sm text-slate-600">
                      {application.name} · {application.email}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={reviewingId === application._id}
                      onClick={() => reviewApplication(application._id, "approved")}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === application._id}
                      onClick={() => reviewApplication(application._id, "rejected")}
                      className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Registered Sellers
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Showing {filteredSellers.length} of {sellers.length} sellers
              </p>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search seller name or email..."
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100 sm:max-w-sm"
            />
          </div>

          {loading ? (
            <p className="p-8 text-slate-600">
              Loading sellers...
            </p>
          ) : error ? (
            <p className="m-6 rounded-lg bg-red-100 p-4 text-red-700">
              {error}
            </p>
          ) : filteredSellers.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-lg font-semibold text-slate-700">
                No sellers found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Approved seller accounts will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Name</th>
                    <th className="px-6 py-4 font-semibold">Email</th>
                    <th className="px-6 py-4 font-semibold">Role</th>
                    <th className="px-6 py-4 font-semibold">Joined</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredSellers.map((seller) => (
                    <tr
                      key={seller._id}
                      data-gsap-item
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {seller.name || "—"}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {seller.email || "—"}
                      </td>

                      <td className="px-6 py-4">
                        <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold capitalize text-shop-navy">
                          {seller.role}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {seller.createdAt
                          ? new Date(
                              seller.createdAt
                            ).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}