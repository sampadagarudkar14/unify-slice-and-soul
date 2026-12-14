// Cart (kept on this device only). Prices shown here are for display; the server re-prices.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface CartLine { id: string; qty: number }
interface CartState {
  lines: CartLine[];
  count: number;
  add: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  replace: (lines: CartLine[]) => void;
}
const KEY = 'unify.cart';
const CartContext = createContext<CartState>({ lines: [], count: 0, add: () => {}, setQty: () => {}, clear: () => {}, replace: () => {} });

function load(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw)
      ? raw.filter((l) => typeof l?.id === 'string' && Number.isInteger(l?.qty) && l.qty > 0 && l.qty <= 20).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(lines)); }, [lines]);
  const add = useCallback((id: string, qty = 1) => setLines((ls) => {
    const found = ls.find((l) => l.id === id);
    if (found) return ls.map((l) => (l.id === id ? { ...l, qty: Math.min(20, l.qty + qty) } : l));
    return ls.length >= 20 ? ls : [...ls, { id, qty: Math.min(20, qty) }];
  }), []);
  const setQty = useCallback((id: string, qty: number) => setLines((ls) =>
    qty <= 0 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty: Math.min(20, qty) } : l))), []);
  const clear = useCallback(() => setLines([]), []);
  const replace = useCallback((next: CartLine[]) => setLines(next.slice(0, 20)), []);
  const value = useMemo(() => ({ lines, count: lines.reduce((n, l) => n + l.qty, 0), add, setQty, clear, replace }), [lines, add, setQty, clear, replace]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
