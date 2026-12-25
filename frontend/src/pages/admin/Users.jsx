
import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.get("/admin/users");
        setUsers(response.data.users || []);
      } catch (err) {
        setError(
          err.response?.data?.message || "Failed to load users."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        (user.name || "").toLowerCase().includes(searchText) ||
        (user.email || "").toLowerCase().includes(searchText);

      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 rounded-3xl bg-shop-navy p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-shop-orange">
            ShopKart Administration
          </p>
          <h1 className="mt-3 text-3xl font-extrabold">
            Users Management
          </h1>
          <p className="mt-3 text-slate-300">
            Search and filter registered marketplace users.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Registered Users
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Showing {filteredUsers.length} of {users.length} users
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100"
              />

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-shop-orange"
              >
                <option value="all">All Roles</option>
                <option value="customer">Customers</option>
                <option value="seller">Sellers</option>
                <option value="admin">Admins</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="p-8 text-slate-600">Loading users...</p>
          ) : error ? (
            <p className="m-6 rounded-lg bg-red-100 p-4 text-red-700">
              {error}
            </p>
          ) : filteredUsers.length === 0 ? (
            <p className="p-8 text-slate-600">
              No matching users found.
            </p>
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
                  {filteredUsers.map((user) => (
                    <tr data-gsap-item key={user._id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {user.name || "—"}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {user.email || "—"}
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold capitalize text-shop-navy">
                          {user.role || "customer"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString()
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
