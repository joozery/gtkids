"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { Badge, Button, Callout, Flex, IconButton, Text } from "@radix-ui/themes";
import { CheckCircle2, Minus, Plus, ShoppingCart } from "lucide-react";
import type { ProductDetail } from "@/lib/types";
import { swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useCartActions } from "@/providers/cart-provider";
import { useStoreSettings } from "@/providers/store-status";
import { OptionPicker } from "./option-picker";
import styles from "./product.module.css";

const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter(Boolean) as string[])];

export function ProductPurchase({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const { add } = useCartActions();
  const { settings } = useStoreSettings();
  // สต็อกสด (หน้าเว็บเป็น static/cache แต่ตัวเลขสต็อกต้องตรงเสมอ)
  const { data } = useSWR<{ stock: Record<string, number> }>(`/products/${product.slug}/stock`, swrFetcher, {
    refreshInterval: 30_000,
  });
  const stock = data?.stock;

  const { variants } = product;
  // ไซส์ที่เลือก → ส่วนสูง/อายุโดยประมาณจากตารางไซส์ (แก้ได้ที่หลังบ้าน) — ไซส์จะตั้งเป็น S/M/L หรือตัวเลขก็ได้
  const chart = settings?.sizeChart;
  const colors = uniq(variants.map((v) => v.color));
  const [color, setColor] = useState(colors[0]);
  const patterns = uniq(variants.filter((v) => v.color === color).map((v) => v.pattern));
  const [pattern, setPattern] = useState<string | undefined>(patterns[0]);
  const activePattern = patterns.includes(pattern ?? "") ? pattern : patterns[0];
  const sizes = uniq(variants.filter((v) => v.color === color && v.pattern === activePattern).map((v) => v.size));
  const [size, setSize] = useState(sizes[0]);
  const activeSize = sizes.includes(size) ? size : sizes[0];
  const sizeHint = (() => {
    if (!chart || !activeSize) return undefined;
    const row = chart.rows.find((r) => r[0]?.trim().toLowerCase() === activeSize.trim().toLowerCase());
    if (!row) return undefined;
    const parts = chart.columns
      .map((c, i) => ({ c, v: row[i] }))
      .filter(({ c, v }) => v && (c.includes("ส่วนสูง") || c.includes("อายุ")))
      .map(({ c, v }) => (c.includes("ส่วนสูง") ? `ส่วนสูง ${v} ซม.` : `อายุ ${v}`));
    return parts.length ? `ไซส์ ${activeSize} · ${parts.join(" · ")} (โดยประมาณ)` : undefined;
  })();

  const variant = variants.find((v) => v.color === color && v.pattern === activePattern && v.size === activeSize);
  const left = variant && stock ? (stock[variant.sku] ?? 0) : undefined;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const stockOf = (pred: (v: ProductDetail["variants"][number]) => boolean) =>
    stock ? variants.filter(pred).reduce((n, v) => n + (stock[v.sku] ?? 0), 0) : undefined;

  const soldOut = left === 0;
  const closed = settings && !settings.storeOpen;
  const tooMany = left !== undefined && qty > left;
  const disabled = !variant || soldOut || tooMany || left === undefined;

  const addToCart = () => {
    if (!variant) return false;
    add(
      {
        sku: variant.sku,
        slug: product.slug,
        name: product.name,
        image: product.images[0] ?? "",
        color: variant.color,
        pattern: variant.pattern,
        size: variant.size,
        price: variant.price,
      },
      qty,
    );
    return true;
  };

  return (
    <Flex direction="column" gap="4">
      <OptionPicker
        label="สี"
        value={color}
        options={colors.map((c) => ({ value: c, soldOut: stockOf((v) => v.color === c) === 0 }))}
        onChange={(c) => {
          setColor(c);
          setAdded(false);
        }}
      />
      {patterns.length > 0 && (
        <OptionPicker
          label="ลาย"
          value={activePattern}
          options={patterns.map((p) => ({ value: p, soldOut: stockOf((v) => v.color === color && v.pattern === p) === 0 }))}
          onChange={(p) => {
            setPattern(p);
            setAdded(false);
          }}
        />
      )}
      <OptionPicker
        label="ไซส์"
        value={activeSize}
        options={sizes.map((s) => ({
          value: s,
          soldOut: stockOf((v) => v.color === color && v.pattern === activePattern && v.size === s) === 0,
        }))}
        onChange={(s) => {
          setSize(s);
          setQty(1);
          setAdded(false);
        }}
      />

      {sizeHint && <Text size="1" color="gray" style={{ marginTop: -8 }}>{sizeHint}</Text>}

      <Flex align="center" gap="3" wrap="wrap">
        {variant && variant.price !== product.price && (
          <Text size="3" weight="bold" className="brand-text">{formatPrice(variant.price)}</Text>
        )}
        {left === undefined ? (
          <Text size="2" color="gray">กำลังตรวจสอบสต็อก…</Text>
        ) : soldOut ? (
          <Badge color="red" size="2">สินค้าหมด</Badge>
        ) : (
          <Text size="2" color={left <= 5 ? "red" : "gray"}>คงเหลือ {left} ชิ้น</Text>
        )}
      </Flex>

      <Flex direction="column" gap="2">
        <Text size="2" weight="medium">จำนวน</Text>
        <Flex align="center" gap="3">
          <IconButton variant="soft" aria-label="ลดจำนวน" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
            <Minus size={14} />
          </IconButton>
          <Text size="3" weight="medium" className={styles.qty} aria-live="polite">{qty}</Text>
          <IconButton
            variant="soft"
            aria-label="เพิ่มจำนวน"
            onClick={() => setQty((q) => q + 1)}
            disabled={left !== undefined && qty >= left}
          >
            <Plus size={14} />
          </IconButton>
        </Flex>
      </Flex>

      <Flex gap="2" wrap="wrap">
        <Button
          size="3"
          disabled={disabled || closed}
          onClick={() => {
            if (addToCart()) router.push("/checkout");
          }}
        >
          สั่งซื้อ
        </Button>
        <Button
          size="3"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            if (addToCart()) setAdded(true);
          }}
        >
          <ShoppingCart size={16} /> เพิ่มลงตะกร้า
        </Button>
      </Flex>

      {closed && <Text size="2" color="red">ร้านปิดรับคำสั่งซื้อชั่วคราว — เพิ่มลงตะกร้าไว้ก่อนได้</Text>}

      {added && (
        <Callout.Root color="green" size="1" role="status">
          <Callout.Icon><CheckCircle2 size={16} /></Callout.Icon>
          <Callout.Text>
            เพิ่มลงตะกร้าแล้ว — <NextLink href="/cart">ดูตะกร้า</NextLink>
          </Callout.Text>
        </Callout.Root>
      )}
    </Flex>
  );
}
