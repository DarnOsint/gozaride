/** The customer's cart in progress, kept per browser tab so it survives tab switches and reloads. */
export type SavedCart = { restaurantId: string; items: Record<string, number> };

const KEY = "gozaride.cart";

export function loadCart(): SavedCart | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCart;
    return typeof parsed?.restaurantId === "string" && parsed.items && typeof parsed.items === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCart(cart: SavedCart | null): void {
  try {
    if (cart) window.sessionStorage.setItem(KEY, JSON.stringify(cart));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable (private mode); the cart then lives only in memory.
  }
}
