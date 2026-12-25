const STORAGE_KEY = "shopkart.recentlyViewed.v1";
const MAX_RECENT_PRODUCTS = 8;

export function getRecentlyViewedProductIds() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id))
      .slice(0, MAX_RECENT_PRODUCTS);
  } catch {
    return [];
  }
}

export function recordRecentlyViewedProduct(productId) {
  if (typeof productId !== "string" || !/^[a-f\d]{24}$/i.test(productId)) {
    return;
  }

  try {
    const nextIds = [
      productId,
      ...getRecentlyViewedProductIds().filter(
        (id) => id.toLowerCase() !== productId.toLowerCase()
      ),
    ].slice(0, MAX_RECENT_PRODUCTS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIds));
    window.dispatchEvent(new Event("shopkart:recently-viewed"));
  } catch (error) {
    console.warn("ShopKart could not save recently viewed products.", error);
  }
}
