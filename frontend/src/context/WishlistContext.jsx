import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../hooks/useAuth.js";
import { WishlistContext } from "./wishlistContext.js";
import { useShoppingAction } from "../hooks/useShoppingAction.js";

export function WishlistProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { requireCustomer } = useShoppingAction();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWishlist = useCallback(
    async (isActive = () => true) => {
      if (user?.role !== "customer") {
        if (isActive()) {
          setProducts([]);
          setError("");
          setLoading(false);
        }
        return;
      }

      if (isActive()) setLoading(true);

      try {
        const response = await api.get("/wishlist");

        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load wishlist.");
        }

        if (isActive()) {
          setProducts(response.data.products || []);
          setError("");
        }
      } catch (requestError) {
        if (isActive()) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Wishlist could not be loaded."
          );
        }
      } finally {
        if (isActive()) setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (authLoading) return undefined;

    let active = true;
    Promise.resolve().then(() => loadWishlist(() => active));

    return () => {
      active = false;
    };
  }, [authLoading, loadWishlist]);

  const toggleWishlist = useCallback(
    async (product) => {
      const productId = product?._id || product?.id;

      if (!productId || user?.role !== "customer") {
        requireCustomer("save items to your wishlist");
        return;
      }

      const alreadySaved = products.some(
        (savedProduct) => savedProduct._id === productId
      );
      setError("");

      try {
        if (alreadySaved) {
          const response = await api.delete(`/wishlist/${productId}`);
          if (!response.data.success) {
            throw new Error(response.data.message || "Unable to remove product.");
          }
          setProducts((current) =>
            current.filter((savedProduct) => savedProduct._id !== productId)
          );
          return;
        }

        const response = await api.post(`/wishlist/${productId}`);
        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to save product.");
        }
        const savedProduct = response.data.product || product;
        setProducts((current) =>
          current.some((item) => item._id === productId)
            ? current
            : [...current, savedProduct]
        );
      } catch (requestError) {
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            "Wishlist could not be updated."
        );
      }
    },
    [products, requireCustomer, user]
  );

  const isWishlisted = useCallback(
    (productId) =>
      products.some((product) => product._id === productId || product.id === productId),
    [products]
  );

  const value = {
    products,
    loading,
    error,
    refreshWishlist: loadWishlist,
    toggleWishlist,
    isWishlisted,
  };

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}
