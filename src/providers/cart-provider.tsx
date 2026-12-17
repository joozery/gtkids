"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

/** แต่ละบรรทัดเก็บข้อมูลสินค้าไว้ด้วย (ราคาจริงตรวจซ้ำที่ server ตอนดูตะกร้า/สั่งซื้อ) */
export type CartItem = {
  sku: string;
  slug: string;
  name: string;
  image: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  qty: number;
};

type CartState = { items: CartItem[]; count: number; subtotal: number; hydrated: boolean };

type CartActions = {
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
  /** อัปเดตราคาตามที่ server แจ้ง */
  syncPrices: (prices: Record<string, number>) => void;
};

// แยก context state/actions — ปุ่มที่แค่เพิ่มของไม่ต้อง re-render เมื่อตะกร้าเปลี่ยน
const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);

const STORAGE_KEY = "gtkids-cart-v2";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const actions = useMemo<CartActions>(
    () => ({
      add: (item, qty = 1) =>
        setItems((prev) =>
          prev.some((l) => l.sku === item.sku)
            ? prev.map((l) => (l.sku === item.sku ? { ...l, ...item, qty: l.qty + qty } : l))
            : [...prev, { ...item, qty }],
        ),
      setQty: (sku, qty) =>
        setItems((prev) => prev.map((l) => (l.sku === sku ? { ...l, qty } : l)).filter((l) => l.qty > 0)),
      remove: (sku) => setItems((prev) => prev.filter((l) => l.sku !== sku)),
      clear: () => setItems([]),
      syncPrices: (prices) =>
        setItems((prev) =>
          prev.some((l) => prices[l.sku] !== undefined && prices[l.sku] !== l.price)
            ? prev.map((l) => (prices[l.sku] !== undefined ? { ...l, price: prices[l.sku] } : l))
            : prev,
        ),
    }),
    [],
  );

  const state = useMemo<CartState>(
    () => ({
      items,
      hydrated,
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: items.reduce((n, i) => n + i.qty * i.price, 0),
    }),
    [items, hydrated],
  );

  return (
    <CartActionsContext value={actions}>
      <CartStateContext value={state}>{children}</CartStateContext>
    </CartActionsContext>
  );
}

export function useCart() {
  const ctx = useContext(CartStateContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

export function useCartActions() {
  const ctx = useContext(CartActionsContext);
  if (!ctx) throw new Error("useCartActions must be used inside <CartProvider>");
  return ctx;
}
