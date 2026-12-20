
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ImagePlus, LoaderCircle, PackagePlus } from "lucide-react";
import api from "../../api/axios";

export default function AddProduct() {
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

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/products", {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
      });

      if (!response.data.success) {
        throw new Error(response.data.message || "Product was not created.");
      }

      navigate("/seller/products", {
        replace: true,
        state: { success: "Product created successfully." },
      });
    } catch (err) {
      setError(
        err.response?.data?.message || "Product add nahi ho paaya."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-shop-orange focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:border-indigo-400 dark:focus:ring-indigo-900";

  const labelClass =
    "block text-sm font-semibold text-slate-700 dark:text-gray-200";

  return (
    <main className="min-h-screen bg-shop-canvas px-4 py-8 dark:bg-gray-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => navigate("/seller/products")}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-shop-orange dark:text-gray-300 dark:hover:text-indigo-400"
        >
          <ArrowLeft size={18} />
          Back to My Products
        </button>

        <div className="mb-8 flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-shop-orange dark:bg-indigo-950 dark:text-indigo-400">
            <PackagePlus size={28} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
              Add New Product
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Add product details to your store.
            </p>
          </div>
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
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Basic Information
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Enter the name and description of your product.
            </p>
          </div>

          <div>
            <label htmlFor="name" className={labelClass}>
              Product Name <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Wireless Headphones"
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
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Describe your product..."
              required
              rows={4}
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
              placeholder="Add verified product specifications..."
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
                placeholder="Only if provided"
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
                placeholder="Only if configured"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="price" className={labelClass}>
                Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                id="price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={handleChange}
                placeholder="1499"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="stock" className={labelClass}>
                Stock Quantity <span className="text-red-500">*</span>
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
              Category <span className="text-red-500">*</span>
            </label>
            <input
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              placeholder="e.g. Electronics"
              required
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="image" className={labelClass}>
              Product Image URL
            </label>

            <div className="relative">
              <ImagePlus
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                id="image"
                name="image"
                type="url"
                value={form.image}
                onChange={handleChange}
                placeholder="https://example.com/image.jpg"
                className={`${inputClass} pl-11`}
              />
            </div>

            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              Optional. Enter a direct HTTP(S) image URL. This project has no image-upload storage integration.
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
              className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-shop-navy px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#203d5d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Adding Product...
                </>
              ) : (
                <>
                  <PackagePlus size={18} />
                  Add Product
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
