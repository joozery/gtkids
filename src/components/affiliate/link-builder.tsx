"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { Button, SegmentedControl, Text, TextField } from "@radix-ui/themes";
import { Check, Copy, Download, Minus, Plus, Search, X } from "lucide-react";
import QRCode from "qrcode";
import { swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import styles from "./portal.module.css";

type Product = { slug: string; name: string; image: string; variants: { sku: string; color: string; pattern?: string; size: string; price: number }[] };
type Line = { sku: string; qty: number };
type Mode = "shop" | "product" | "basket";

const noopSubscribe = () => () => {};
const vLabel = (v: Product["variants"][number]) => `${v.color}${v.pattern ? `/${v.pattern}` : ""} · ไซส์ ${v.size} · ${formatPrice(v.price)}`;

const priceRange = (p: Product) => {
  const prices = p.variants.map((v) => v.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return lo === hi ? formatPrice(lo) : `${formatPrice(lo)} – ${formatPrice(hi)}`;
};

/** เลือกสินค้าจากรูป — ค้นหาตามชื่อได้ */
function ProductGrid({ products, selected, onPick }: { products: Product[]; selected: string; onPick: (slug: string) => void }) {
  const [q, setQ] = useState("");
  const list = q.trim() ? products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())) : products;
  return (
    <div>
      <TextField.Root placeholder="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)} mb="3">
        <TextField.Slot><Search size={16} /></TextField.Slot>
      </TextField.Root>
      <div className={styles.pgrid} role="listbox" aria-label="เลือกสินค้า">
        {list.map((p) => (
          <button key={p.slug} type="button" role="option" aria-selected={selected === p.slug} data-on={selected === p.slug} className={styles.pcard} onClick={() => onPick(p.slug)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
            {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className={styles.pimg} />}
            <b>{p.name}</b>
            <small>{priceRange(p)}</small>
            {selected === p.slug && <span className={styles.ptick}><Check size={14} /></span>}
          </button>
        ))}
        {!list.length && <Text size="2" color="gray">ไม่พบสินค้า</Text>}
      </div>
    </div>
  );
}

/** สร้างลิงก์สำหรับไปปักในไลฟ์/โพสต์ — ลิงก์ร้าน, ลิงก์สินค้า หรือลิงก์ตะกร้าที่ใส่สินค้าไว้ให้แล้ว */
export function LinkBuilder({ code }: { code: string }) {
  const { data } = useSWR<{ products: Product[] }>("/affiliate/products", swrFetcher);
  const products = data?.products ?? [];
  const [mode, setMode] = useState<Mode>("shop");
  const [slug, setSlug] = useState("");
  const [pick, setPick] = useState({ slug: "", sku: "", qty: "1" });
  const [lines, setLines] = useState<Line[]>([]);
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const [qrState, setQrState] = useState({ url: "", data: "" });

  const skuInfo = (sku: string) => {
    for (const p of products) {
      const v = p.variants.find((x) => x.sku === sku);
      if (v) return { p, v };
    }
  };

  let url = "";
  if (origin) {
    if (mode === "shop") url = `${origin}/?ref=${code}`;
    else if (mode === "product" && slug) url = `${origin}/products/${slug}?ref=${code}`;
    else if (mode === "basket" && lines.length) {
      url = `${origin}/b?ref=${code}&i=${lines.map((l) => `${encodeURIComponent(l.sku)}:${l.qty}`).join(",")}`;
    }
  }

  useEffect(() => {
    if (!url) return;
    let alive = true;
    QRCode.toDataURL(url, { margin: 1, width: 480 }).then((data) => alive && setQrState({ url, data })).catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  const qr = qrState.url === url ? qrState.data : "";

  const pickProduct = products.find((p) => p.slug === pick.slug);
  const total = lines.reduce((n, l) => n + (skuInfo(l.sku)?.v.price ?? 0) * l.qty, 0);

  function addLine() {
    if (!pick.sku) return;
    const qty = Math.max(1, Math.min(50, Math.round(Number(pick.qty) || 1)));
    setLines((prev) => (prev.some((l) => l.sku === pick.sku) ? prev.map((l) => (l.sku === pick.sku ? { ...l, qty } : l)) : [...prev, { sku: pick.sku, qty }]));
    setPick({ slug: pick.slug, sku: "", qty: "1" });
  }

  return (
    <div className={styles.card}>
      <h2>สร้างลิงก์ไปแชร์</h2>
      <p>เอาไปปักในคอมเมนต์ไลฟ์ ลิงก์ในโปรไฟล์ หรือแปะในโพสต์ — ลูกค้าที่กดแล้วสั่งซื้อภายในเวลาที่ร้านกำหนดจะนับเป็นของคุณ</p>

      <SegmentedControl.Root value={mode} onValueChange={(v) => setMode(v as Mode)} style={{ marginBottom: 12 }}>
        <SegmentedControl.Item value="shop">ลิงก์ร้าน</SegmentedControl.Item>
        <SegmentedControl.Item value="product">ลิงก์สินค้า</SegmentedControl.Item>
        <SegmentedControl.Item value="basket">ลิงก์ตะกร้า</SegmentedControl.Item>
      </SegmentedControl.Root>

      {mode === "product" && <ProductGrid products={products} selected={slug} onPick={setSlug} />}

      {mode === "basket" && (
        <div style={{ marginBottom: 12 }}>
          <Text as="div" size="2" color="gray" mb="2">เลือกสินค้าที่อยากให้ลูกค้าเห็นในตะกร้าทันทีที่กดลิงก์</Text>

          {lines.length > 0 && (
            <div className={styles.basket}>
              {lines.map((l) => {
                const info = skuInfo(l.sku);
                const setQty = (qty: number) => setLines(lines.map((x) => (x.sku === l.sku ? { ...x, qty: Math.max(1, Math.min(50, qty)) } : x)));
                return (
                  <div key={l.sku} className={styles.bline}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
                    {info?.p.image ? <img src={info.p.image} alt="" /> : <span className={styles.pimg} />}
                    <div className={styles.binfo}>
                      <b>{info?.p.name ?? l.sku}</b>
                      <small>{info ? vLabel(info.v) : ""}</small>
                    </div>
                    <div className={styles.stepper}>
                      <button type="button" aria-label="ลด" onClick={() => setQty(l.qty - 1)}><Minus size={14} /></button>
                      <span>{l.qty}</span>
                      <button type="button" aria-label="เพิ่ม" onClick={() => setQty(l.qty + 1)}><Plus size={14} /></button>
                    </div>
                    <button type="button" className={styles.bdel} aria-label="เอาออก" onClick={() => setLines(lines.filter((x) => x.sku !== l.sku))}><X size={16} /></button>
                  </div>
                );
              })}
              <div className={styles.btotal}><span>รวมในตะกร้า</span><b>{formatPrice(total)}</b></div>
            </div>
          )}

          <ProductGrid products={products} selected={pick.slug} onPick={(v) => setPick({ slug: v, sku: "", qty: "1" })} />

          {pickProduct && (
            <div className={styles.vpanel}>
              <div className={styles.vhead}>
                {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
                {pickProduct.image ? <img src={pickProduct.image} alt="" /> : <span className={styles.pimg} />}
                <div><b>{pickProduct.name}</b><small>เลือกสี / ไซส์ที่จะใส่ตะกร้า</small></div>
              </div>
              <div className={styles.chips}>
                {pickProduct.variants.map((v) => (
                  <button key={v.sku} type="button" data-on={pick.sku === v.sku} className={styles.chip} onClick={() => setPick({ ...pick, sku: v.sku })}>
                    {v.color}{v.pattern ? `/${v.pattern}` : ""} · {v.size}
                    <small>{formatPrice(v.price)}</small>
                  </button>
                ))}
              </div>
              <div className={styles.vfoot}>
                <TextField.Root style={{ width: 96 }} type="number" min={1} max={50} aria-label="จำนวน" value={pick.qty} onChange={(e) => setPick({ ...pick, qty: e.target.value })}>
                  <TextField.Slot side="right">ชิ้น</TextField.Slot>
                </TextField.Root>
                <Button type="button" disabled={!pick.sku} onClick={addLine}><Plus size={14} /> เพิ่มในตะกร้า</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {url ? (
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div className={styles.linkBox}>
              <span style={{ flex: 1 }}>{url}</span>
              <Button size="1" variant="soft" onClick={() => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "คัดลอกแล้ว" : "คัดลอก"}
              </Button>
            </div>
          </div>
          {qr && (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
              <img src={qr} alt="QR code ของลิงก์" className={styles.qr} />
              <Button asChild size="1" variant="soft" mt="2"><a href={qr} download={`gtkids-${code}.png`}><Download size={14} /> ดาวน์โหลด QR</a></Button>
            </div>
          )}
        </div>
      ) : (
        <Text size="2" color="gray">{mode === "product" ? "เลือกสินค้าเพื่อสร้างลิงก์" : "เพิ่มสินค้าอย่างน้อย 1 รายการเพื่อสร้างลิงก์"}</Text>
      )}
    </div>
  );
}
