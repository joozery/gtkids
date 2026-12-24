"use client";

import { useState } from "react";
import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import { Minus, Plus, Search, Star, X } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { vLabel, type Draft, type Product } from "./live-types";
import styles from "./live.module.css";

/** เลือกสินค้าจากรูป → เลือกสี/ไซส์ → ปักลงตะกร้า */
export function BasketEditor({ products, draft, setDraft }: { products: Product[]; draft: Draft; setDraft: (d: Draft) => void }) {
  const [q, setQ] = useState("");
  const [slug, setSlug] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [qty, setQty] = useState("1");
  const list = q.trim() ? products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())) : products;
  const open = products.find((p) => p.slug === slug);
  const info = (sku: string) => {
    for (const p of products) {
      const v = p.variants.find((x) => x.sku === sku);
      if (v) return { p, v };
    }
  };
  const setLine = (sku: string, n: number) => setDraft({ ...draft, basket: draft.basket.map((b) => (b.sku === sku ? { ...b, qty: Math.max(1, Math.min(20, n)) } : b)) });
  const total = draft.basket.reduce((n, b) => n + (info(b.sku)?.v.price ?? 0) * b.qty, 0);
  const toggle = (sku: string) => setPicked((p) => (p.includes(sku) ? p.filter((x) => x !== sku) : [...p, sku]));
  /** ปักทุกตัวเลือกที่ติ๊กไว้ในครั้งเดียว (ข้ามสินค้าได้ — เลือกชิ้นนี้ แล้วสลับไปชิ้นอื่นต่อได้) */
  const add = () => {
    if (!picked.length) return;
    const n = Math.max(1, Math.min(20, Math.round(Number(qty)) || 1));
    let basket = draft.basket;
    for (const sku of picked) {
      basket = basket.some((b) => b.sku === sku)
        ? basket.map((b) => (b.sku === sku ? { ...b, qty: Math.min(20, b.qty + n) } : b))
        : [...basket, { sku, qty: n }];
    }
    setDraft({ ...draft, basket: basket.slice(0, 30) });
    setPicked([]);
    setQty("1");
  };
  const inBasket = (slug: string) => draft.basket.filter((b) => products.find((p) => p.slug === slug)?.variants.some((v) => v.sku === b.sku)).length;
  const pickedIn = (slug: string) => picked.filter((s) => products.find((p) => p.slug === slug)?.variants.some((v) => v.sku === s)).length;

  return (
    <div className={styles.field}>
      <Text size="2" weight="medium">ตะกร้าที่ปักให้ผู้ชม ({draft.basket.length})</Text>
      {draft.basket.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          {draft.basket.map((b) => {
            const x = info(b.sku);
            const featured = draft.featuredSku === b.sku;
            return (
              <div key={b.sku} className={styles.bline} data-featured={featured}>
                {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
                {x?.p.image ? <img src={x.p.image} alt="" /> : <span className={styles.thumb} style={{ width: 48, height: 48 }} />}
                <div className={styles.itemInfo}>
                  <b>{x?.p.name ?? b.sku}</b>
                  <small>{x ? `${vLabel(x.v)} · ${formatPrice(x.v.price)}` : "สินค้านี้อาจหมด/เลิกขาย"}</small>
                </div>
                <div className={styles.stepper}>
                  <button type="button" aria-label="ลด" onClick={() => setLine(b.sku, b.qty - 1)}><Minus size={14} /></button>
                  <span>{b.qty}</span>
                  <button type="button" aria-label="เพิ่ม" onClick={() => setLine(b.sku, b.qty + 1)}><Plus size={14} /></button>
                </div>
                <button type="button" className={styles.iconBtn} data-on={featured} aria-label={featured ? "เลิกเน้นสินค้านี้" : "เน้นสินค้านี้ (กำลังโชว์)"} title="เน้นสินค้าที่กำลังโชว์" onClick={() => setDraft({ ...draft, featuredSku: featured ? "" : b.sku })}>
                  <Star size={17} fill={featured ? "currentColor" : "none"} />
                </button>
                <button type="button" className={styles.iconBtn} aria-label="เอาออก" onClick={() => setDraft({ ...draft, basket: draft.basket.filter((x2) => x2.sku !== b.sku), featuredSku: featured ? "" : draft.featuredSku })}>
                  <X size={17} />
                </button>
              </div>
            );
          })}
          <Flex justify="between"><Text size="2" color="gray">รวมทั้งตะกร้า</Text><Text size="2" weight="bold">{formatPrice(total)}</Text></Flex>
        </div>
      )}

      <TextField.Root placeholder="ค้นหาสินค้าที่จะปัก" value={q} onChange={(e) => setQ(e.target.value)}>
        <TextField.Slot><Search size={16} /></TextField.Slot>
      </TextField.Root>
      <div className={styles.pgrid}>
        {list.map((p) => (
          <button key={p.slug} type="button" className={styles.pcard} data-on={slug === p.slug} onClick={() => setSlug(p.slug)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
            {p.image && <img src={p.image} alt="" loading="lazy" />}
            <b>{p.name}</b>
            {(inBasket(p.slug) > 0 || pickedIn(p.slug) > 0) && (
              <span className={styles.pmark}>{pickedIn(p.slug) > 0 ? `เลือก ${pickedIn(p.slug)}` : `ปักแล้ว ${inBasket(p.slug)}`}</span>
            )}
          </button>
        ))}
        {!list.length && <Text size="2" color="gray">ไม่พบสินค้า</Text>}
      </div>
      {open && (
        <div className={styles.vpanel}>
          <Flex justify="between" align="center" gap="2">
            <Text size="2" weight="medium">{open.name} — เลือกได้หลายตัวเลือก</Text>
            <Button type="button" size="1" variant="ghost" onClick={() => {
              const all = open.variants.map((v) => v.sku);
              setPicked((p) => (all.every((s) => p.includes(s)) ? p.filter((s) => !all.includes(s)) : [...new Set([...p, ...all])]));
            }}>เลือกทั้งหมด</Button>
          </Flex>
          <div className={styles.chips}>
            {open.variants.map((v) => (
              <button key={v.sku} type="button" className={styles.chip} data-on={picked.includes(v.sku)} onClick={() => toggle(v.sku)}>
                {vLabel(v)}
                <small>{formatPrice(v.price)}</small>
              </button>
            ))}
          </div>
          <Flex gap="2" align="center">
            <TextField.Root style={{ width: 96 }} type="number" min={1} max={20} aria-label="จำนวน" value={qty} onChange={(e) => setQty(e.target.value)}>
              <TextField.Slot side="right">ชิ้น</TextField.Slot>
            </TextField.Root>
            <Button type="button" disabled={!picked.length} onClick={add}><Plus size={14} /> ปักลงตะกร้า{picked.length ? ` (${picked.length})` : ""}</Button>
          </Flex>
        </div>
      )}
    </div>
  );
}
