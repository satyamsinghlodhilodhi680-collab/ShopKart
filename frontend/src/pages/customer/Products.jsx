
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import ProductCard, { ProductCardSkeleton } from "../../components/ProductCard.jsx";
import RecentlyViewedProducts from "../../components/RecentlyViewedProducts.jsx";
import ProductSearchBox from "../../components/ProductSearchBox.jsx";
import api from "../../api/axios";
import { useCart } from "../../hooks/useCart.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useWishlist } from "../../hooks/useWishlist.js";
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  LoaderCircle,
  Mic,
  MicOff,
  Camera,
  GitCompare,
} from "lucide-react";

const PAGE_SIZE = 12;

function parseVoiceQuery(transcript, categories) {
  let search = transcript.trim();
  let minPrice;
  let maxPrice;
  let category;

  const maxPattern =
    /(?:under|below|less than|up to|upto|तक|से कम)\s*(?:₹|rs\.?\s*)?([\d,]+)|(?:₹|rs\.?\s*)([\d,]+)|([\d,]+)\s*(?:तक|से कम)/iu;
  const maxMatch = search.match(maxPattern);
  if (maxMatch) {
    maxPrice = maxMatch.slice(1).find(Boolean)?.replaceAll(",", "");
    search = search.replace(maxPattern, " ");
  }

  const minPattern =
    /(?:above|over|more than|से अधिक|से ज्यादा)\s*(?:₹|rs\.?\s*)?([\d,]+)|([\d,]+)\s*(?:से अधिक|से ज्यादा)/iu;
  const minMatch = search.match(minPattern);
  if (minMatch) {
    minPrice = minMatch.slice(1).find(Boolean)?.replaceAll(",", "");
    search = search.replace(minPattern, " ");
  }

  const matchedCategory = categories.find((item) =>
    search.toLocaleLowerCase().includes(item.toLocaleLowerCase())
  );
  if (matchedCategory) {
    category = matchedCategory;
    const categoryStart = search
      .toLocaleLowerCase()
      .indexOf(matchedCategory.toLocaleLowerCase());
    search =
      search.slice(0, categoryStart) +
      " " +
      search.slice(categoryStart + matchedCategory.length);
  }

  search = search.replace(/\s+/g, " ").trim();
  return {
    search: search || null,
    category: category || null,
    minPrice: minPrice || null,
    maxPrice: maxPrice || null,
  };
}

function readImageAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIndex = dataUrl.indexOf(",");
      if (commaIndex < 0) {
        reject(new Error("The selected image could not be read."));
        return;
      }
      resolve(dataUrl.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error("The selected image could not be read."));
    reader.readAsDataURL(file);
  });
}

export default function Products() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 0,
    total: 0,
  });
  const [searchDraft, setSearchDraft] = useState({
    query: searchParams.get("search") || "",
    value: searchParams.get("search") || "",
  });
  const [priceLimit, setPriceLimit] = useState(
    searchParams.get("maxPrice") || "5000"
  );
  const [minimumPrice, setMinimumPrice] = useState(
    searchParams.get("minPrice") || ""
  );
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const [visualImage, setVisualImage] = useState(null);
  const visualImageInputRef = useRef(null);
  const [visualConsent, setVisualConsent] = useState(false);
  const [visualCategory, setVisualCategory] = useState("");
  const [visualMinimumPrice, setVisualMinimumPrice] = useState("");
  const [visualMaximumPrice, setVisualMaximumPrice] = useState("");
  const [visualResults, setVisualResults] = useState(null);
  const [visualDescription, setVisualDescription] = useState("");
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualError, setVisualError] = useState("");
  const [compareSelections, setCompareSelections] = useState([]);
  const [comparisonProducts, setComparisonProducts] = useState([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState("");
  const [comparisonExplanations, setComparisonExplanations] = useState([]);
  const [comparisonAiError, setComparisonAiError] = useState("");
  const [comparisonAiLoading, setComparisonAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [popularityAvailable, setPopularityAvailable] = useState(true);
  const { addToCart } = useCart();
  const { user } = useAuth();
  const {
    error: wishlistError,
    isWishlisted,
    toggleWishlist,
  } = useWishlist();

  const queryString = searchParams.toString();
  const committedSearch = searchParams.get("search") || "";
  const search =
    searchDraft.query === committedSearch ? searchDraft.value : committedSearch;
  const selectedCategory = searchParams.get("category") || "All Categories";
  const selectedSort = searchParams.get("sort") || "featured";
  const selectedMinRating = searchParams.get("minRating") || "";
  const currentPage = Number(searchParams.get("page") || 1);
  const inStockOnly = searchParams.get("inStock") === "true";
  const categoryOptions = ["All Categories", ...categories];
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const textToSpeechSupported =
    typeof window !== "undefined" && Boolean(window.speechSynthesis);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    },
    []
  );

  useEffect(() => {
    let active = true;

    api
      .get("/products/categories")
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load categories.");
        }

        if (active) setCategories(response.data.categories || []);
      })
      .catch((err) => {
        if (active) {
          setCategoryError(
            err.response?.data?.message || err.message || "Unable to load categories."
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(queryString);
    const sortValues = {
      featured: "newest",
      "price-low": "price-asc",
      "price-high": "price-desc",
      popular: "popular",
      rating: "rating",
    };
    const maxPriceValue = query.get("maxPrice");
    const minPriceValue = query.get("minPrice");
    const maxPrice =
      maxPriceValue === null ? Number.NaN : Number(maxPriceValue);
    const minPrice =
      minPriceValue === null ? Number.NaN : Number(minPriceValue);
    const params = {
      page: query.get("page") || "1",
      limit: PAGE_SIZE,
      sort: sortValues[query.get("sort")] || "newest",
    };

    if (query.get("search")) params.search = query.get("search");
    if (query.get("category")) params.category = query.get("category");
    if (Number.isFinite(maxPrice) && maxPrice >= 0) {
      params.maxPrice = maxPrice;
    }
    if (Number.isFinite(minPrice) && minPrice >= 0) {
      params.minPrice = minPrice;
    }
    const minRating = Number(query.get("minRating"));
    if (query.get("minRating") && Number.isFinite(minRating)) {
      params.minRating = minRating;
    }
    if (query.get("inStock") === "true") params.inStock = "true";

    api
      .get("/products/all", { params })
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load products.");
        }

        if (active) {
          setProducts(response.data.products || []);
          setPagination({
            page: response.data.pagination?.page || 1,
            pages: response.data.pagination?.pages || 0,
            total: response.data.count || 0,
          });
          setPopularityAvailable(response.data.popularityAvailable !== false);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Products could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [queryString]);

  function updateFilters(updates) {
    const nextParams = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === "") {
        nextParams.delete(key);
      } else {
        nextParams.set(key, String(value));
      }
    });

    nextParams.set("page", "1");
    setError("");
    setLoading(true);
    if (Object.hasOwn(updates, "minPrice")) {
      setMinimumPrice(updates.minPrice || "");
    }
    setSearchParams(nextParams);
  }

  function handleSearch(event) {
    event.preventDefault();
    updateFilters({ search: search.trim() || null });
  }

  function updateSearch(value) {
    setSearchDraft({ query: committedSearch, value });
  }

  function clearFilters() {
    updateSearch("");
    setPriceLimit("5000");
    setMinimumPrice("");
    setError("");
    setLoading(true);
    setSearchParams({});
  }

  function startVoiceSearch() {
    if (!speechSupported) {
      setVoiceStatus("Voice search is not supported by this browser. Use typed search instead.");
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    setVoiceStatus("Listening. Say a product name and optional category or price limit.");
    setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || "";
      if (!transcript) {
        setVoiceStatus("No clear speech was recognized. Try again or use typed search.");
        return;
      }

      setVoiceTranscript(transcript);
      const parsed = parseVoiceQuery(transcript, categories);
      updateSearch(parsed.search || "");
      updateFilters({
        ...parsed,
        category: parsed.category || searchParams.get("category"),
        minPrice: parsed.minPrice || searchParams.get("minPrice"),
        maxPrice: parsed.maxPrice || searchParams.get("maxPrice"),
      });
      setVoiceStatus(`Searching ShopKart inventory for: “${transcript}”`);
    };

    recognition.onerror = (event) => {
      setVoiceStatus(
        event.error === "not-allowed"
          ? "Microphone permission was denied. Allow it in your browser or use typed search."
          : `Voice recognition failed (${event.error || "unknown error"}). Use typed search or try again.`
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setVoiceStatus("Voice recognition could not start. Use typed search or try again.");
    }
  }

  function stopVoiceSearch() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  function speakProduct(product) {
    if (!textToSpeechSupported) return;
    const utterance = new SpeechSynthesisUtterance(
      `${product.name}. ${product.category}. Price ${Number(product.price).toLocaleString("en-IN")} rupees. ${
        Number(product.stock) > 0
          ? `${product.stock} in stock.`
          : "Currently out of stock."
      }`
    );
    utterance.lang = voiceLanguage;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function handleVisualSearch(event) {
    event.preventDefault();
    setVisualError("");
    setVisualResults(null);

    if (!visualImage) {
      setVisualError("Choose a JPEG, PNG, or WebP image to search.");
      return;
    }
    if (!visualConsent) {
      setVisualError("Consent is required before sending this image for recognition.");
      return;
    }

    setVisualLoading(true);
    try {
      const imageData = await readImageAsBase64(visualImage);
      const response = await api.post("/products/visual-search", {
        consent: true,
        image: { mimeType: visualImage.type, data: imageData },
        ...(visualCategory && { category: visualCategory }),
        ...(visualMinimumPrice && { minPrice: visualMinimumPrice }),
        ...(visualMaximumPrice && { maxPrice: visualMaximumPrice }),
      });

      setVisualResults(response.data.products || []);
      setVisualDescription(response.data.recognizedDescription || "");
    } catch (err) {
      setVisualError(
        err.response?.data?.message ||
          err.message ||
          "Visual product search failed."
      );
    } finally {
      setVisualLoading(false);
      setVisualImage(null);
      setVisualConsent(false);
      if (visualImageInputRef.current) visualImageInputRef.current.value = "";
    }
  }

  function toggleCompare(product) {
    const id = String(product._id || product.id);
    setCompareError("");
    setCompareSelections((current) => {
      if (current.some((item) => String(item._id || item.id) === id)) {
        return current.filter((item) => String(item._id || item.id) !== id);
      }
      if (current.length >= 4) {
        setCompareError("Compare up to four products at a time.");
        return current;
      }
      return [...current, product];
    });
    setComparisonProducts([]);
    setComparisonExplanations([]);
    setComparisonAiError("");
  }

  async function loadComparison() {
    if (compareSelections.length < 2) {
      setCompareError("Select at least two products to compare.");
      return;
    }

    setCompareLoading(true);
    setCompareError("");
    try {
      const ids = compareSelections.map((product) => product._id || product.id);
      const response = await api.get("/products/compare", {
        params: { ids: ids.join(",") },
      });
      setComparisonProducts(response.data.products || []);
      setComparisonExplanations([]);
      setComparisonAiError("");
    } catch (err) {
      setCompareError(
        err.response?.data?.message || "Products could not be compared."
      );
    } finally {
      setCompareLoading(false);
    }
  }

  async function loadAiComparisonExplanations() {
    if (comparisonProducts.length < 2) return;
    setComparisonAiLoading(true);
    setComparisonAiError("");
    try {
      const response = await api.post("/products/compare/explanations", {
        ids: comparisonProducts.map((product) => String(product._id)),
      });
      setComparisonExplanations(response.data.explanations || []);
    } catch (err) {
      setComparisonAiError(
        err.response?.data?.message ||
          "AI comparison explanations could not be generated."
      );
    } finally {
      setComparisonAiLoading(false);
    }
  }

  const comparedProductIds = new Set(
    compareSelections.map((product) => String(product._id || product.id))
  );
  const lowestComparedPrice = comparisonProducts.length
    ? Math.min(...comparisonProducts.map((product) => Number(product.price)))
    : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-shop-navy text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-shop-orange">
            Explore ShopKart
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Find your next favorite
          </h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Search live ShopKart listings, narrow your choices and compare products using their actual catalog details.
          </p>

          <ProductSearchBox
            value={search}
            onChange={updateSearch}
            onSubmit={handleSearch}
            onSelect={(product) => navigate(`/products/${product._id}`)}
            onClear={() => updateFilters({ search: null })}
            placeholder="Search by name, category, or description..."
            className="mt-7 max-w-2xl"
          />

          <div className="mt-4 flex max-w-2xl flex-col gap-3 rounded-xl border border-white/15 bg-white/10 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">Hindi and English voice search</p>
              <p className="mt-1 text-xs text-slate-300">
                Clicking Start requests microphone permission. Browser speech services may process audio; ShopKart does not record or store it. Voice only searches inventory and never adds items to your cart.
              </p>
              {voiceTranscript && (
                <p className="mt-2 text-sm text-amber-200">
                  Heard: “{voiceTranscript}”
                </p>
              )}
              {voiceStatus && (
                <p role="status" className="mt-2 text-sm text-slate-200">
                  {voiceStatus}
                </p>
              )}
            </div>
            <label className="text-sm text-white">
              <span className="sr-only">Voice search language</span>
              <select
                value={voiceLanguage}
                onChange={(event) => setVoiceLanguage(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                <option value="en-IN">English</option>
                <option value="hi-IN">हिन्दी</option>
              </select>
            </label>
            <button
              type="button"
              onClick={isListening ? stopVoiceSearch : startVoiceSearch}
              disabled={!speechSupported}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isListening ? "Stop" : "Start voice search"}
            </button>
          </div>
          {!speechSupported && (
            <p className="mt-2 max-w-2xl text-xs text-slate-300">
              This browser does not support speech recognition. Typed search remains available.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="visual-search-title">
        <form
          onSubmit={handleVisualSearch}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-start gap-3">
            <Camera className="mt-1 h-6 w-6 shrink-0 text-indigo-700" />
            <div>
              <h2 id="visual-search-title" className="text-xl font-bold text-slate-900">
                Find products from an image
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Gemini recognizes visible attributes and matches them against real ShopKart catalog text. The image is processed in memory and is not saved by ShopKart; it is sent to Google Gemini, whose retention is governed by your provider account terms. Results are not image-embedding matches.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
              Product image (JPEG, PNG, or WebP; up to 4 MB)
              <input
                ref={visualImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  setVisualImage(file);
                  setVisualConsent(false);
                  setVisualResults(null);
                  setVisualError("");
                  if (
                    file &&
                    (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                      file.size > 4 * 1024 * 1024)
                  ) {
                    setVisualError("Choose a JPEG, PNG, or WebP image up to 4 MB.");
                    setVisualImage(null);
                  }
                }}
                className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Catalog category
              <select
                value={visualCategory}
                onChange={(event) => setVisualCategory(event.target.value)}
                className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-slate-700">
                Min price
                <input
                  type="number"
                  min="0"
                  value={visualMinimumPrice}
                  onChange={(event) => setVisualMinimumPrice(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Max price
                <input
                  type="number"
                  min="0"
                  value={visualMaximumPrice}
                  onChange={(event) => setVisualMaximumPrice(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={visualConsent}
              onChange={(event) => setVisualConsent(event.target.checked)}
              className="mt-1 accent-indigo-600"
            />
            I consent to sending this selected image to Google Gemini for visual attribute recognition.
          </label>
          {visualError && (
            <p role="alert" className="mt-3 text-sm text-red-700">{visualError}</p>
          )}
          <button
            type="submit"
            disabled={visualLoading || !visualImage || !visualConsent}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-3 font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {visualLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {visualLoading ? "Recognizing image..." : "Search by image"}
          </button>
        </form>
        {visualResults && (
          <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
            <h3 className="font-bold text-slate-900">Image search results</h3>
            {visualDescription && (
              <p className="mt-1 text-sm text-slate-700">Recognized: {visualDescription}</p>
            )}
            <p className="mt-1 text-xs text-slate-600">
              Matches are actual active ShopKart products ranked by catalog-text overlap with recognized attributes.
            </p>
            {visualResults.length === 0 ? (
              <p className="mt-4 text-sm text-slate-700">No matching products were found in the current catalog.</p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {visualResults.map((product) => (
                  <div key={product._id} className="space-y-2">
                    <ProductCard
                      product={product}
                      onAddToCart={addToCart}
                      onToggleWishlist={toggleWishlist}
                      isWishlisted={isWishlisted(product._id)}
                      onToggleCompare={toggleCompare}
                      isCompared={comparedProductIds.has(String(product._id))}
                      onSpeakProduct={textToSpeechSupported ? speakProduct : undefined}
                    />
                    <p className="text-xs text-slate-700">
                      Catalog text overlap: {product.similarity}% · matched: {product.matchReasons.join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-8 sm:px-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-8 lg:px-8">
        <div className="col-span-full flex items-center justify-between rounded-2xl border border-shop-line bg-white px-4 py-3 lg:hidden">
          <span className="text-sm font-semibold text-shop-navy">
            {pagination.total} products
          </span>
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-shop-navy px-4 py-2 text-sm font-bold text-white"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {filtersOpen ? "Hide filters" : "Filters"}
          </button>
        </div>
        <div className={`${filtersOpen ? "block" : "hidden"} lg:block`}>
        <aside className="h-fit rounded-2xl border border-shop-line bg-white p-5 shadow-sm lg:sticky lg:top-36">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <SlidersHorizontal className="h-5 w-5" />
              Filters
            </h2>
            <button
              onClick={clearFilters}
              className="text-sm font-medium text-amber-700 hover:text-amber-900"
            >
              Clear
            </button>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">
              Category
            </h3>
            <div className="space-y-2">
              {categoryOptions.map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-3 text-sm text-slate-600"
                >
                  <input
                    type="radio"
                    name="category"
                    checked={selectedCategory === item}
                    onChange={() =>
                      updateFilters({
                        category: item === "All Categories" ? null : item,
                      })
                    }
                    className="accent-amber-500"
                  />
                  {item}
                </label>
              ))}
            </div>
            {categoryError && (
              <p role="alert" className="mt-3 text-xs text-red-600">
                {categoryError}
              </p>
            )}
          </div>

          <div className="mt-7 border-t border-slate-100 pt-5">
            <label className="block text-sm font-semibold text-slate-800">
              Minimum price
              <input
                type="number"
                min="0"
                value={minimumPrice}
                onChange={(event) => setMinimumPrice(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
              />
            </label>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Maximum Price
              </h3>
              <span className="text-sm font-bold text-slate-900">
                ₹{Number(priceLimit).toLocaleString("en-IN")}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="50000"
              step="500"
              value={priceLimit}
              onChange={(event) => setPriceLimit(event.target.value)}
              className="mt-4 w-full cursor-pointer accent-amber-500"
              aria-label="Maximum price"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>₹0</span>
              <span>₹50,000</span>
            </div>
            <button
              type="button"
              onClick={() =>
                updateFilters({
                  minPrice: minimumPrice || null,
                  maxPrice: priceLimit,
                })
              }
              className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Apply price
            </button>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <label className="block text-sm font-semibold text-slate-800">
              Minimum rating
              <select
                value={selectedMinRating}
                onChange={(event) =>
                  updateFilters({ minRating: event.target.value || null })
                }
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
              >
                <option value="">Any rating</option>
                <option value="3">3 stars and up</option>
                <option value="4">4 stars and up</option>
                <option value="4.5">4.5 stars and up</option>
              </select>
            </label>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(event) =>
                  updateFilters({
                    inStock: event.target.checked ? "true" : null,
                  })
                }
                className="accent-amber-500"
              />
              In stock only
            </label>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">
              Category and price filters are applied to live catalog results.
            </p>
          </div>
        </aside>
        </div>

        <section>
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                All Products
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Showing {pagination.total} products
              </p>
            </div>

            <label className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 sm:self-auto">
              <ArrowUpDown className="h-4 w-4" />
              <span>Sort:</span>
              <select
                value={selectedSort}
                onChange={(event) => updateFilters({ sort: event.target.value })}
                className="max-w-40 bg-transparent font-semibold text-slate-800 outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Top rated</option>
                <option value="popular">Most popular</option>
              </select>
            </label>
          </div>

          {selectedSort === "popular" && !popularityAvailable && (
            <p role="status" className="mb-4 text-sm text-slate-500">
              No qualifying sales data is available yet; showing newest matching products.
            </p>
          )}

          {user?.role === "customer" && wishlistError && (
            <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {wishlistError}
            </p>
          )}

          {compareSelections.length > 0 && (
            <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-indigo-950">
                  {compareSelections.length} of 4 products selected
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCompareSelections([]);
                      setComparisonProducts([]);
                      setCompareError("");
                    }}
                    className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-800"
                  >
                    Clear selection
                  </button>
                  <button
                    type="button"
                    onClick={loadComparison}
                    disabled={compareSelections.length < 2 || compareLoading}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {compareLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <GitCompare className="h-4 w-4" />}
                    Compare selected
                  </button>
                </div>
              </div>
              {compareError && <p role="alert" className="mt-2 text-sm text-red-700">{compareError}</p>}
            </div>
          )}

          {comparisonProducts.length > 0 && (
            <div className="mb-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                <h3 className="text-lg font-bold text-slate-900">Product comparison</h3>
                <button
                  type="button"
                  onClick={loadAiComparisonExplanations}
                  disabled={comparisonAiLoading}
                  className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-60"
                >
                  {comparisonAiLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  Generate AI explanations
                </button>
              </div>
              <p className="px-5 pb-3 text-xs text-slate-500">
                Requesting AI explanations sends these public catalog fields to Google Gemini. Verify claims against the actual data below.
              </p>
              {comparisonAiError && (
                <p role="alert" className="mx-5 mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{comparisonAiError}</p>
              )}
              {comparisonExplanations.length > 0 && (
                <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
                  {comparisonExplanations.map((item) => {
                    const product = comparisonProducts.find(
                      (candidate) => String(candidate._id) === item.productId
                    );
                    return (
                      <article key={item.productId} className="rounded-xl bg-indigo-50 p-4">
                        <h4 className="font-bold text-slate-900">{product?.name || "Selected product"}</h4>
                        <p className="mt-2 text-sm font-semibold text-slate-800">Strengths</p>
                        <ul className="list-disc pl-5 text-sm text-slate-700">
                          {item.strengths.map((text, index) => <li key={`${text}-${index}`}>{text}</li>)}
                        </ul>
                        <p className="mt-2 text-sm font-semibold text-slate-800">Limitations</p>
                        <ul className="list-disc pl-5 text-sm text-slate-700">
                          {item.weaknesses.map((text, index) => <li key={`${text}-${index}`}>{text}</li>)}
                        </ul>
                      </article>
                    );
                  })}
                </div>
              )}
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="p-3">Product information</th>
                    {comparisonProducts.map((product) => (
                      <th key={product._id} className="min-w-52 p-3 align-top">
                        <div className="font-bold text-slate-900">{product.name}</div>
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          disabled={Number(product.stock) <= 0}
                          className="mt-2 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
                        >
                          {Number(product.stock) > 0 ? "Add to cart" : "Out of stock"}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {[
                    ["Actual price", (product) => `₹${Number(product.price).toLocaleString("en-IN")}`],
                    ["Specifications", (product) => product.specifications || "Not provided by seller"],
                    ["Warranty", (product) => product.warranty || "Not provided by seller"],
                    ["Availability", (product) => Number(product.stock) > 0 ? `${product.stock} in stock` : "Unavailable"],
                    [
                      "Verified customer ratings",
                      (product) =>
                        Number(product.numReviews) > 0
                          ? `${Number(product.averageRating).toFixed(2)} / 5 (${product.numReviews} delivered-purchase reviews)`
                          : "No published reviews yet",
                    ],
                    ["Return policy", (product) => product.returnPolicy || "Not provided by seller"],
                    ["Seller", (product) => product.seller?.name || "Seller information unavailable"],
                  ].map(([label, valueFor]) => (
                    <tr key={label}>
                      <th scope="row" className="min-w-44 p-3 font-semibold">{label}</th>
                      {comparisonProducts.map((product) => (
                        <td key={product._id} className="p-3 align-top">{valueFor(product)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="p-3 font-semibold">Relative trade-offs</th>
                    {comparisonProducts.map((product) => (
                      <td key={product._id} className="p-3 align-top">
                        <p>
                          {Number(product.price) === lowestComparedPrice
                            ? "Lowest listed price among selected products."
                            : "Higher listed price than the lowest-priced selection."}
                        </p>
                        <p className="mt-1">
                          {Number(product.stock) > 0
                            ? "Currently available in the listed stock quantity."
                            : "Currently unavailable."}
                        </p>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}

{loading ? (
  <div
    aria-label="Loading products"
    aria-busy="true"
    className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
  >
    {Array.from({ length: PAGE_SIZE }, (_, index) => (
      <ProductCardSkeleton key={index} />
    ))}
  </div>
) : error ? (
  <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
    {error}
  </div>
) : products.length === 0 ? (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
    <Search className="mx-auto h-10 w-10 text-slate-400" />
    <h3 className="mt-4 text-lg font-bold text-slate-900">
      No products found
    </h3>
    <p className="mt-2 text-sm text-slate-500">
      Try another search or clear your filters.
    </p>
    <button
      onClick={clearFilters}
      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700"
    >
      <X className="h-4 w-4" />
      Clear Filters
    </button>
  </div>
) : (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
    {products.map((product) => (
      <ProductCard
        key={product._id || product.id}
        product={product}
        onAddToCart={addToCart}
        onToggleWishlist={toggleWishlist}
        isWishlisted={isWishlisted(product._id || product.id)}
        onToggleCompare={toggleCompare}
        isCompared={comparedProductIds.has(String(product._id || product.id))}
        onSpeakProduct={textToSpeechSupported ? speakProduct : undefined}
      />
    ))}
  </div>
)}

          {!loading && !error && pagination.pages > 1 && (
            <nav
              aria-label="Product pages"
              className="mt-8 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => updateFilters({ page: currentPage - 1 })}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                type="button"
                disabled={currentPage >= pagination.pages}
                onClick={() => updateFilters({ page: currentPage + 1 })}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
          <RecentlyViewedProducts className="mt-12" />
        </section>
      </div>
    </div>
  );
}
