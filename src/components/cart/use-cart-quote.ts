"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { useCart, useCartActions } from "@/providers/cart-provider";

export type CartQuote = {
  lines: { sku: string; price: number; stock: number; available: boolean }[];
  subtotal: number;
  shippingFee: number;
  total: number;
  freeShippingMin: number;
};

/** ตรวจราคา/สต็อก/ค่าส่งล่าสุดจาก server ทุกครั้งที่ตะกร้าเปลี่ยน */
export function useCartQuote() {
  const { items, hydrated } = useCart();
  const { syncPrices } = useCartActions();
  const body = items.map((i) => ({ sku: i.sku, qty: i.qty }));
  const key = hydrated && body.length ? ["/cart/quote", JSON.stringify(body)] : null;
  const { data, error, isLoading } = useSWR<CartQuote>(key, ([path, json]: [string, string]) =>
    api<CartQuote>(path, { body: { items: JSON.parse(json) } }),
    { keepPreviousData: true },
  );

  useEffect(() => {
    if (data) syncPrices(Object.fromEntries(data.lines.filter((l) => l.available).map((l) => [l.sku, l.price])));
  }, [data, syncPrices]);

  const issues = data
    ? items.flatMap((i) => {
        const l = data.lines.find((x) => x.sku === i.sku);
        if (!l || !l.available) return [{ sku: i.sku, message: "สินค้านี้ไม่พร้อมขายแล้ว" }];
        if (l.stock === 0) return [{ sku: i.sku, message: "สินค้าหมด" }];
        if (i.qty > l.stock) return [{ sku: i.sku, message: `เหลือเพียง ${l.stock} ชิ้น` }];
        return [];
      })
    : [];

  return { quote: data, error, isLoading, issues };
}
