export function calculateSubtotal(items: Array<{ price: number; quantity: number }>) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function clampQuantity(quantity: number) {
  return Math.max(1, Math.min(99, quantity));
}
