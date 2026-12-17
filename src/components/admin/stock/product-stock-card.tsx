"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useState } from "react";
import { Badge, Checkbox, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { History, Minus, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { levelColor, levelLabel, levelOf, type ProductGroup } from "./stock-utils";
import type { StockItem } from "./types";
import styles from "./stock.module.css";

type Props = {
  group: ProductGroup;
  selected: Set<string>;
  onSelect: (skus: string[], on: boolean) => void;
  onChanged: (item: StockItem) => void;
  onOpen: (item: StockItem) => void;
  onError: (message: string) => void;
};

export function ProductStockCard({ group, selected, onSelect, onChanged, onOpen, onError }: Props) {
  const skus = group.items.map((i) => i.sku);
  const allOn = skus.every((s) => selected.has(s));
  const someOn = !allOn && skus.some((s) => selected.has(s));

  return (
    <section className={styles.card}>
      <header className={styles.cardHead}>
        <Checkbox
          checked={allOn ? true : someOn ? "indeterminate" : false}
          onCheckedChange={(v) => onSelect(skus, v === true)}
          aria-label={`เลือกทุก SKU ของ ${group.name}`}
        />
        <span className={styles.thumb}>{group.image && <Image src={group.image} alt="" fill sizes="44px" />}</span>
        <span className={styles.cardTitle}>
          <NextLink href={`/admin/products/${group.productId}`}>{group.name}</NextLink>
          <small>{group.items.length} ตัวเลือก</small>
        </span>
        <span className={styles.cardTotal}>
          <b>{group.total.toLocaleString("th-TH")}</b>
          <small>ชิ้นรวม</small>
        </span>
      </header>
      <ul className={styles.rows}>
        {group.items.map((i) => (
          <StockRow
            key={i.sku}
            item={i}
            checked={selected.has(i.sku)}
            onCheck={(on) => onSelect([i.sku], on)}
            onChanged={onChanged}
            onOpen={() => onOpen(i)}
            onError={onError}
          />
        ))}
      </ul>
    </section>
  );
}

function StockRow({
  item,
  checked,
  onCheck,
  onChanged,
  onOpen,
  onError,
}: {
  item: StockItem;
  checked: boolean;
  onCheck: (on: boolean) => void;
  onChanged: (item: StockItem) => void;
  onOpen: () => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const level = levelOf(item);
  // แถบระดับสต็อกเทียบกับ 3 เท่าของจุดเตือน
  const pct = Math.min(100, Math.round((Math.max(0, item.stock) / Math.max(1, item.lowStock * 3)) * 100));

  async function step(delta: number) {
    setBusy(true);
    try {
      const res = await api<{ item: StockItem }>(`/admin/stock/${encodeURIComponent(item.sku)}/adjust`, { body: { delta } });
      onChanged(res.item);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles.row} data-level={level} data-inactive={!item.active || undefined}>
      <Checkbox checked={checked} onCheckedChange={(v) => onCheck(v === true)} aria-label={`เลือก ${item.sku}`} />
      <span className={styles.variant}>
        <span className={styles.size}>{item.size}</span>
        <span className={styles.variantText}>
          <Text size="2">{item.color}{item.pattern ? ` · ${item.pattern}` : ""}</Text>
          <span className={styles.sku}>{item.sku}</span>
        </span>
      </span>
      <span className={styles.price}>{formatPrice(item.price)}</span>
      <span className={styles.level}>
        <span className={styles.levelTop}>
          <Badge color={levelColor[level]} variant="soft" size="1">{levelLabel[level]}</Badge>
          <small>เตือนที่ {item.lowStock}</small>
        </span>
        <span className={styles.bar} aria-hidden><span style={{ width: `${pct}%` }} /></span>
      </span>
      <span className={styles.stepper}>
        <IconButton size="1" variant="soft" color="gray" disabled={busy || item.stock <= 0} onClick={() => step(-1)} aria-label={`ลด ${item.sku} 1 ชิ้น`}>
          <Minus size={14} />
        </IconButton>
        <span className={styles.qty} aria-live="polite">{item.stock}</span>
        <IconButton size="1" variant="soft" disabled={busy} onClick={() => step(1)} aria-label={`เพิ่ม ${item.sku} 1 ชิ้น`}>
          <Plus size={14} />
        </IconButton>
      </span>
      <Tooltip content="ปรับหลายชิ้น / ดูประวัติ">
        <IconButton size="2" variant="ghost" color="gray" onClick={onOpen} aria-label={`ปรับสต็อกและดูประวัติ ${item.sku}`}>
          <History size={16} />
        </IconButton>
      </Tooltip>
    </li>
  );
}
