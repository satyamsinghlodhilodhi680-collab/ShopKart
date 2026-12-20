import { useContext } from "react";
import { ShoppingActionContext } from "../context/shoppingActionContext.js";

export function useShoppingAction() {
  const context = useContext(ShoppingActionContext);
  if (!context) throw new Error("useShoppingAction must be used inside ShoppingActionProvider.");
  return context;
}
