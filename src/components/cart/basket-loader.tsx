"use client";

import { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Container, Flex, Text } from "@radix-ui/themes";
import { api } from "@/lib/api";
import { captureRef } from "@/lib/ref";
import { useCart, useCartActions } from "@/providers/cart-provider";
import type { CartItem } from "@/providers/cart-provider";

/** ลิงก์ตะกร้าที่นายหน้าสร้าง: /b?ref=CODE&i=SKU:จำนวน,SKU:จำนวน → ใส่สินค้าในตะกร้าให้แล้วไปหน้าตะกร้า */
export function BasketLoader() {
  const params = useSearchParams();
  const router = useRouter();
  const { hydrated } = useCart();
  const { add, remove } = useCartActions();
  const [state, setState] = useState<"loading" | "partial" | "empty">("loading");
  const ran = useRef(false);

  useEffect(() => {
    if (!hydrated || ran.current) return;
    ran.current = true;
    const items = (params.get("i") ?? "")
      .split(",")
      .map((p) => {
        const [sku, qty] = p.split(":");
        return { sku: decodeURIComponent(sku ?? ""), qty: Math.max(1, Math.min(50, Number(qty) || 1)) };
      })
      .filter((i) => i.sku)
      .slice(0, 50);
    const ref = params.get("ref");

    (async () => {
      if (ref) await captureRef(ref);
      if (!items.length) return setState("empty");
      try {
        const res = await api<{ lines: (CartItem & { qty: number })[]; missing: number }>("/basket", { body: { items } });
        // ลบก่อนเพิ่ม — กดลิงก์ซ้ำจำนวนจะไม่ทบ
        for (const l of res.lines) {
          remove(l.sku);
          const { qty, ...item } = l;
          add(item, qty);
        }
        if (!res.lines.length) return setState("empty");
        if (res.missing > 0) return setState("partial");
        router.replace("/cart");
      } catch {
        setState("empty");
      }
    })();
  }, [hydrated, params, router, add, remove]);

  return (
    <Container size="1" py="9">
      <Flex direction="column" align="center" gap="3" style={{ textAlign: "center" }}>
        {state === "loading" && <Text size="3">กำลังเตรียมตะกร้า…</Text>}
        {state === "partial" && (
          <>
            <Text size="3" weight="medium">ใส่สินค้าในตะกร้าแล้ว</Text>
            <Text size="2" color="gray">สินค้าบางรายการหมดหรือเลิกขายแล้ว จึงไม่ได้ถูกเพิ่ม</Text>
            <Button asChild size="3"><NextLink href="/cart">ไปที่ตะกร้า</NextLink></Button>
          </>
        )}
        {state === "empty" && (
          <>
            <Text size="3" weight="medium">ไม่พบสินค้าในลิงก์นี้</Text>
            <Text size="2" color="gray">สินค้าอาจหมดหรือลิงก์ไม่ถูกต้อง</Text>
            <Button asChild size="3"><NextLink href="/products">ดูสินค้าทั้งหมด</NextLink></Button>
          </>
        )}
      </Flex>
    </Container>
  );
}
