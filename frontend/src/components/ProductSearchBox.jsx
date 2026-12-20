import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import api from "../api/axios";

export default function ProductSearchBox({
  value,
  onChange,
  onSubmit,
  onSelect,
  onClear,
  placeholder = "Search products...",
  className = "",
}) {
  const [suggestionState, setSuggestionState] = useState({
    search: "",
    status: "idle",
    products: [],
    error: "",
  });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const blurTimer = useRef(null);

  useEffect(() => {
    const search = value.trim();
    if (search.length < 2) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSuggestionState({ search, status: "loading", products: [], error: "" });
      try {
        const response = await api.get("/products/all", {
          params: { search, page: 1, limit: 6, sort: "newest" },
          signal: controller.signal,
        });
        setSuggestionState({
          search,
          status: "ready",
          products: response.data.products || [],
          error: "",
        });
      } catch (error) {
        if (error.code !== "ERR_CANCELED") {
          setSuggestionState({
            search,
            status: "error",
            products: [],
            error:
              error.response?.data?.message ||
              "Search suggestions are unavailable.",
          });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const search = value.trim();
  const resultIsCurrent = suggestionState.search === search;
  const suggestions = resultIsCurrent ? suggestionState.products : [];
  const loading =
    search.length >= 2 &&
    (!resultIsCurrent || suggestionState.status === "loading");
  const suggestionError =
    resultIsCurrent && suggestionState.status === "error"
      ? suggestionState.error
      : "";

  function chooseSuggestion(product) {
    setShowSuggestions(false);
    onSelect?.(product);
  }

  return (
    <div className={`relative ${className}`}>
      <form
        onSubmit={onSubmit}
        className="flex gap-2 rounded-xl bg-white p-2 shadow-lg focus-within:ring-2 focus-within:ring-amber-400"
      >
        <Search className="ml-3 mt-3 h-5 w-5 shrink-0 text-slate-500" />
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setShowSuggestions(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setShowSuggestions(false), 120);
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 px-2 py-3 text-slate-900 outline-none"
          aria-label="Search products"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls="product-search-suggestions"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setShowSuggestions(false);
              onClear?.();
            }}
            aria-label="Clear search"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        )}
        {loading && <LoaderCircle className="mt-3 h-5 w-5 animate-spin text-slate-500" />}
        <button
          type="submit"
          className="rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300"
        >
          Search
        </button>
      </form>

      {showSuggestions && value.trim().length >= 2 && (
        <div
          id="product-search-suggestions"
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl"
        >
          {suggestionError ? (
            <p role="status" className="px-4 py-3 text-sm text-rose-700">
              {suggestionError}
            </p>
          ) : loading ? (
            <p role="status" className="px-4 py-3 text-sm text-slate-500">
              Searching products...
            </p>
          ) : suggestions.length > 0 ? (
            suggestions.map((product) => (
              <button
                key={product._id}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(product)}
                className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50"
              >
                {product.image ? (
                  <img
                    src={product.image}
                    alt=""
                    className="h-10 w-10 rounded-md bg-slate-100 object-contain"
                  />
                ) : (
                  <span className="h-10 w-10 rounded-md bg-slate-100" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {product.name}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {[product.brand, product.category].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-sm font-bold">
                  ₹{Number(product.price).toLocaleString("en-IN")}
                </span>
              </button>
            ))
          ) : (
            <p className="px-4 py-3 text-sm text-slate-500">
              No matching products found.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
