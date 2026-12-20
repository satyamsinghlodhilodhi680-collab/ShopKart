
import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { CartContext } from "./cartContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { useShoppingAction } from "../hooks/useShoppingAction.js";
const CART_KEY = "shopkart-cart";

function getSavedCart() {
  try {
    const savedCart = JSON.parse(
      localStorage.getItem(CART_KEY) || "[]"
    );

    if (!Array.isArray(savedCart)) return [];

    return savedCart.map((item) => ({
      ...item,
      id: String(item.id || item._id),
      quantity: Math.max(1, Number(item.quantity) || 1),
      price: Number(item.price) || 0,
    }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const { requireCustomer } = useShoppingAction();
  const [cart, setCart] = useState(getSavedCart);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((product, quantity = 1) => {
    if (user?.role !== "customer" && !requireCustomer("add this item to your cart")) {
      return false;
    }
    const productId = String(product._id || product.id);

    if (!productId || productId === "undefined") return false;

    const category =
      typeof product.category === "object"
        ? product.category?.name || "General"
        : product.category || "General";

    setCart((currentCart) => {
      const existingItem = currentCart.find(
        (item) => String(item.id) === productId
      );

      if (existingItem) {
        return currentCart.map((item) =>
          String(item.id) === productId
            ? {
                ...item,
                quantity: Math.min(
                  10,
                  Number(item.quantity || 1) + Number(quantity || 1)
                ),
              }
            : item
        );
      }

      return [
        ...currentCart,
        {
          id: productId,
          name: product.name,
          price: Number(product.price) || 0,
          category,
          image: product.image || "",
          quantity: Math.min(10, Math.max(1, Number(quantity) || 1)),
        },
      ];
    });
    return true;
  }, [requireCustomer, user?.role]);

  const updateQuantity = useCallback((id, change) => {
    setCart((currentCart) =>
      currentCart.map((item) =>
        String(item.id) === String(id)
          ? {
              ...item,
              quantity: Math.max(
                1,
                Math.min(10, Number(item.quantity || 1) + change)
              ),
            }
          : item
      )
    );
  }, []);

  const removeItem = useCallback((id) => {
    setCart((currentCart) =>
      currentCart.filter((item) => String(item.id) !== String(id))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const totalItems = cart.reduce(
    (total, item) => total + Number(item.quantity || 1),
    0
  );

  const subtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  const value = {
    cart,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    totalItems,
    subtotal,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}
