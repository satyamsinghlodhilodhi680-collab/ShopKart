
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import api from "../../api/axios";

export default function EditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    brand: "",
    description: "",
    specifications: "",
    warranty: "",
    returnPolicy: "",
    price: "",
    category: "",
    image: "",
    stock: "0",
    isActive: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await api.get(`/products/my-products/${id}`);
        const product = response.data.product;

        if (!product) {
          setError("Product was not found in your seller account.");
          return;
        }

        setForm({
          name: product.name || "",
          brand: product.brand || "",
          description: product.description || "",
          specifications: product.specifications || "",
          warranty: product.warranty || "",
          returnPolicy: product.returnPolicy || "",
          price: String(product.price ?? ""),
          category: product.category || "",
          image: product.image || "",
          stock: String(product.stock ?? 0),
          isActive: product.isActive !== false,
        });
      } catch (err) {
        setError(
          err.response?.data?.message || "Product could not be loaded."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await api.put(`/products/${id}`, {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
      });

      if (!response.data.success) {
        throw new Error(response.data.message || "Product was not updated.");
      }

      navigate("/seller/products", {
        replace: true,
        state: { success: "Product updated successfully." },
      });
    } catch (err) {
      setError(
        err.response?.data?.message || "Product update nahi ho paaya."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:border-indigo-400 dark:focus:ring-indigo-900";

  const labelClass =
    "block text-sm font-semibold text-slate-700 dark:text-gray-200";

  if (loading) {
    return (
      <main className="flex min-h-64 items-center justify-center gap-3 text-gray-600 dark:text-gray-300">
        <LoaderCircle size={22} className="animate-spin" />
        Loading product...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-gray-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/seller/products"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-shop-orange dark:text-gray-300 dark:hover:text-indigo-400"
        >
          <ArrowLeft size={18} />
          Back to My Products
        </Link>

        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
            Edit Product
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Update your product information.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-8"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="name" className={labelClass}>
              Product Name *
            </label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="brand" className={labelClass}>
              Brand
            </label>
            <input
              id="brand"
              name="brand"
              value={form.brand}
              onChange={handleChange}
              maxLength={100}
              placeholder="Optional brand name"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="description" className={labelClass}>
              Description *
            </label>
            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={4}
              required
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="specifications" className={labelClass}>
              Specifications
            </label>
            <textarea
              id="specifications"
              name="specifications"
              value={form.specifications}
              onChange={handleChange}
              maxLength={2000}
              rows={3}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="warranty" className={labelClass}>
                Warranty
              </label>
              <input
                id="warranty"
                name="warranty"
                value={form.warranty}
                onChange={handleChange}
                maxLength={200}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="returnPolicy" className={labelClass}>
                Return Policy
              </label>
              <input
                id="returnPolicy"
                name="returnPolicy"
                value={form.returnPolicy}
                onChange={handleChange}
                maxLength={1000}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="price" className={labelClass}>
                Price (₹) *
              </label>
              <input
                id="price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={handleChange}
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="stock" className={labelClass}>
                Stock Quantity *
              </label>
              <input
                id="stock"
                name="stock"
                type="number"
                min="0"
                step="1"
                value={form.stock}
                onChange={handleChange}
                required
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="category" className={labelClass}>
              Category *
            </label>
            <input
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="image" className={labelClass}>
              Product Image URL
            </label>
            <input
              id="image"
              name="image"
              type="url"
              value={form.image}
              onChange={handleChange}
              className={inputClass}
            />
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              Existing image URL is preserved unless you change it. Image upload storage is not configured in this project.
            </p>
          </div>

          <div>
            <label htmlFor="isActive" className={labelClass}>
              Product Status
            </label>
            <select
              id="isActive"
              name="isActive"
              value={form.isActive ? "active" : "inactive"}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  isActive: event.target.value === "active",
                }))
              }
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-6 dark:border-gray-800 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => navigate("/seller/products")}
              className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-shop-navy px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
