"use client";

import Image from "next/image";
import NextLink from "next/link";
import { Switch, Tooltip } from "@radix-ui/themes";
import { EyeOff, ImageOff, Pencil } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { stockLevel, summarizeSizes, type ProductRow } from "./products-utils";
import styles from "./products-list.module.css";

type ItemProps = {
  p: ProductRow;
  categoryName: string;
  busy: boolean;
  onToggle: (p: ProductRow, active: boolean) => void;
};

const href = (p: ProductRow) => `/admin/products/${encodeURIComponent(p.slug)}`;

function Price({ p }: { p: ProductRow }) {
  if (!p.variantCount) return <span className={styles.muted}>ยังไม่มีราคา</span>;
  return (
    <>
      {formatPrice(p.minPrice)}
      {p.maxPrice > p.minPrice && <span className={styles.priceMax}> – {formatPrice(p.maxPrice)}</span>}
    </>
  );
}

export function StockPill({ p }: { p: ProductRow }) {
  const level = stockLevel(p);
  const text =
    level === "none"
      ? "ไม่มีตัวเลือกที่เปิดขาย"
      : level === "out"
        ? "หมดทุกตัวเลือก"
        : level === "low"
          ? `${p.stock.toLocaleString("th-TH")} ชิ้น · ${p.outCount ? `หมด ${p.outCount}` : `ใกล้หมด ${p.lowStockCount}`}`
          : `${p.stock.toLocaleString("th-TH")} ชิ้น`;
  return (
    <span className={styles.stockPill} data-level={level}>
      <span className={styles.stockDot} />
      {text}
    </span>
  );
}

function Thumb({ p, sizes }: { p: ProductRow; sizes: string }) {
  return p.image ? (
    <Image src={p.image} alt="" fill sizes={sizes} className={styles.img} />
  ) : (
    <span className={styles.noImage}><ImageOff size={20} aria-hidden /></span>
  );
}

function ActiveSwitch({ p, busy, onToggle }: Omit<ItemProps, "categoryName">) {
  return (
    <Tooltip content={p.active ? "แสดงบนหน้าร้านอยู่ — กดเพื่อซ่อน" : "ซ่อนจากหน้าร้านอยู่ — กดเพื่อแสดง"}>
      <Switch
        size="1"
        checked={p.active}
        disabled={busy}
        onCheckedChange={(v) => onToggle(p, v)}
        aria-label={`แสดง ${p.name} บนหน้าร้าน`}
      />
    </Tooltip>
  );
}

/** มุมมองการ์ด */
export function ProductCard({ p, categoryName, busy, onToggle }: ItemProps) {
  return (
    <article className={styles.card} data-hidden={!p.active}>
      <NextLink href={href(p)} className={styles.cardMedia} aria-label={`แก้ไข ${p.name}`}>
        <Thumb p={p} sizes="(max-width: 640px) 50vw, 240px" />
        <span className={styles.badges}>
          {!p.active && <span className={styles.badge} data-tone="gray"><EyeOff size={11} /> ซ่อนอยู่</span>}
          {p.badge && <span className={styles.badge} data-tone="brand">{p.badge}</span>}
          {p.onSale && <span className={styles.badge} data-tone="red">ลดราคา</span>}
        </span>
        <span className={styles.editHint}><Pencil size={14} /> แก้ไข</span>
      </NextLink>
      <div className={styles.cardBody}>
        <span className={styles.category}>{categoryName}</span>
        <NextLink href={href(p)} className={styles.name}>{p.name}</NextLink>
        <span className={styles.price}><Price p={p} /></span>
        <span className={styles.meta}>
          {p.colors.length ? `${p.colors.length} สี` : ""}
          {p.sizes.length ? ` · ไซส์ ${summarizeSizes(p.sizes)}` : ""}
        </span>
      </div>
      <div className={styles.cardFoot}>
        <StockPill p={p} />
        <ActiveSwitch p={p} busy={busy} onToggle={onToggle} />
      </div>
    </article>
  );
}

/** มุมมองรายการ */
export function ProductListRow({ p, categoryName, busy, onToggle }: ItemProps) {
  return (
    <div className={styles.row} data-hidden={!p.active} role="row">
      <NextLink href={href(p)} className={styles.rowMain} role="cell">
        <span className={styles.rowThumb}><Thumb p={p} sizes="48px" /></span>
        <span className={styles.rowTitle}>
          <span className={styles.name}>{p.name}</span>
          <span className={styles.meta}>
            {p.variantCount} ตัวเลือก
            {p.colors.length ? ` · ${p.colors.slice(0, 3).join(", ")}${p.colors.length > 3 ? ` +${p.colors.length - 3}` : ""}` : ""}
            {p.sizes.length ? ` · ${summarizeSizes(p.sizes)}` : ""}
          </span>
        </span>
      </NextLink>
      <span className={styles.rowCat} role="cell">
        {categoryName}
        {p.badge && <span className={styles.badge} data-tone="brand">{p.badge}</span>}
      </span>
      <span className={styles.rowPrice} role="cell"><Price p={p} /></span>
      <span className={styles.rowStock} role="cell"><StockPill p={p} /></span>
      <span className={styles.rowActive} role="cell">
        <ActiveSwitch p={p} busy={busy} onToggle={onToggle} />
        <span className={styles.rowActiveLabel}>{p.active ? "แสดง" : "ซ่อน"}</span>
      </span>
    </div>
  );
}
