
import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // Products API ko agle backend step mein banayenge.
        const response = await api.get("/admin/products");
        setProducts(response.data.products || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Products load nahi ho paaye."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return products.filter(
      (product) =>
        (product.name || "").toLowerCase().includes(searchText) ||
        (product.category || "").toLowerCase().includes(searchText)
    );
  }, [products, search]);

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 rounded-3xl bg-shop-navy p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-shop-orange">
            ShopKart Administration
          </p>

          <h1 className="mt-3 text-3xl font-extrabold">
            Products Management
          </h1>

          <p className="mt-3 text-slate-300">
            View and search products listed on your marketplace.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-shop-line bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                All Products
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Showing {filteredProducts.length} of {products.length} products
              </p>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or category..."
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-shop-orange focus:ring-2 focus:ring-orange-100 sm:max-w-sm"
            />
          </div>

          {loading ? (
            <p className="p-8 text-slate-600">Loading products...</p>
          ) : error ? (
            <p className="m-6 rounded-lg bg-red-100 p-4 text-red-700">
              {error}
            </p>
          ) : filteredProducts.length === 0 ? (
            <p className="p-8 text-slate-600">
              No products found. Products will appear here after the products API is connected.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Product</th>
                    <th className="px-6 py-4 font-semibold">Category</th>
                    <th className="px-6 py-4 font-semibold">Price</th>
                    <th className="px-6 py-4 font-semibold">Stock</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((product) => (
                    <tr data-gsap-item key={product._id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {product.name || "—"}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {product.category || "—"}
                      </td>

                      <td className="px-6 py-4 font-semibold text-slate-900">
                        ₹{Number(product.price || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {product.stock ?? 0}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            product.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {product.isActive ? "Active" : "Inactive"}
                        </span>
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
