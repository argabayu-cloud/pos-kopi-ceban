const CART_KEY_PREFIX = "kopiceban_cart_";

export function getCartKey(tableNumber) {
  return `${CART_KEY_PREFIX}${tableNumber}`;
}

export function getCart(tableNumber) {
  if (!tableNumber) return [];
  try { return JSON.parse(localStorage.getItem(getCartKey(tableNumber))) || []; }
  catch { return []; }
}

export function saveCart(cart, tableNumber) {
  if (!tableNumber) throw new TypeError("A table number is required to save a cart.");
  const key = getCartKey(tableNumber);
  localStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new CustomEvent("oru:cart", { detail: { key } }));
}
