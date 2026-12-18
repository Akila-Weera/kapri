import { describe, it, expect } from 'vitest';

import { calculateSubtotal, clampQuantity } from '../../app/src/utils/cart';

describe('Cart Calculations', () => {
  it('calculates subtotal correctly for single item', () => {
    const items = [{ price: 1500, quantity: 2 }];
    expect(calculateSubtotal(items)).toBe(3000);
  });

  it('calculates subtotal correctly for multiple items', () => {
    const items = [
      { price: 1500, quantity: 2 },
      { price: 2000, quantity: 1 },
      { price: 500,  quantity: 3 },
    ];
    expect(calculateSubtotal(items)).toBe(6500);
  });

  it('returns 0 for empty cart', () => {
    expect(calculateSubtotal([])).toBe(0);
  });

  it('clamps quantity to minimum 1', () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-5)).toBe(1);
  });

  it('clamps quantity to maximum 99', () => {
    expect(clampQuantity(100)).toBe(99);
    expect(clampQuantity(999)).toBe(99);
  });

  it('allows valid quantities', () => {
    expect(clampQuantity(1)).toBe(1);
    expect(clampQuantity(50)).toBe(50);
    expect(clampQuantity(99)).toBe(99);
  });
});
