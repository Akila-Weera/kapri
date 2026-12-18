import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { calculateSubtotal, clampQuantity } from '../utils/cart';
import type { CartItem } from '../types';

const CART_KEY = import.meta.env.MODE + '-kapri-cart';

function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  currency: string;
  addItem: (item: CartItem) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCart());

  // Persist cart across refreshes so nothing vanishes
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { /* ignore */ }
  }, [items]);

  const addItem = useCallback((newItem: CartItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === newItem.product_id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === newItem.product_id
            ? { ...i, quantity: clampQuantity(i.quantity + newItem.quantity) }
            : i,
        );
      }
      if (prev.length >= 30) return prev; // MCP limit
      return [...prev, { ...newItem, quantity: clampQuantity(newItem.quantity) }];
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.product_id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const clamped = clampQuantity(quantity);
    setItems((prev) =>
      prev.map((i) => (i.product_id === productId ? { ...i, quantity: clamped } : i)),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = calculateSubtotal(items);
  const currency = items[0]?.currency || 'LKR';

  return (
    <CartContext.Provider
      value={{ items, itemCount, subtotal, currency, addItem, removeItem, updateQuantity, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
