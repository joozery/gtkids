"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Flex,
  Text,
  TextArea,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, Check, Copy, ExternalLink, Minus, Plus, Radio, RefreshCw, Search, Star, Trash2, X } from "lucide-react";
import { api, swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { BrowserBroadcast } from "./browser-broadcast";
import styles from "./live.module.css";

type Product = { slug: string; name: string; image: string; variants: { sku: string; color: string; pattern?: string; size: string; price: number }[] };
type Basket = { sku: string; qty: number }[];
type Live = {
  id: string;
  title: string;
  description: string;
  status: "idle" | "live" | "ended";
  sourceUrl: string;
  basket: Basket;
  featuredSku: string | null;
  streamKey: string;
  ingestUrl: string;
  whipUrl: string;
  playback: { type: string; src: string } | null;
  startedAt: string | null;
};
type Draft = { title: string; description: string; sourceUrl: string; basket: Basket; featuredSku: string };

const STATUS = { idle: { label: "ยังไม่เริ่ม", color: "gray" }, live: { label: "กำลังไลฟ์", color: "red" }, ended: { label: "จบแล้ว", color: "gray" } } as const;
const blank: Draft = { title: "", description: "", sourceUrl: "", basket: [], featuredSku: "" };
const toDraft = (l: Live): Draft => ({ title: l.title, description: l.description, sourceUrl: l.sourceUrl, basket: l.basket, featuredSku: l.featuredSku ?? "" });
const vLabel = (v: Product["variants"][number]) => `${v.color}${v.pattern ? `/${v.pattern}` : ""} · ${v.size}`;

function CopyBox({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className={styles.copyBox}>
      <span title={value}>{value}</span>
      <Button size="1" variant="soft" aria-label={`คัดลอก${label}`} onClick={() => navigator.clipboard.writeText(value).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); })}>
        {ok ? <Check size={14} /> : <Copy size={14} />} {ok ? "แล้ว" : "คัดลอก"}
      </Button>
    </div>
  );
}

/** เลือกสินค้าจากรูป → เลือกสี/ไซส์ → ปักลงตะกร้า */
function BasketEditor({ products, draft, setDraft }: { products: Product[]; draft: Draft; setDraft: (d: Draft) => void }) {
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

/** จัดการห้องไลฟ์ — ใช้ทั้งหลังบ้าน (base=/admin/lives) และพอร์ทัลนายหน้า (base=/affiliate/lives) */
export function LiveStudio({ base, settingsHint }: { base: string; settingsHint?: React.ReactNode }) {
  const { data, mutate } = useSWR<{ lives: Live[]; enabled: boolean; ingest: boolean }>(base, swrFetcher, { refreshInterval: 15_000 });
  const products = useSWR<{ products: Product[] }>(`${base}/products`, swrFetcher).data?.products ?? [];
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const cur = data?.lives.find((l) => l.id === editing);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const open = (l: Live | "new") => {
    setEditing(l === "new" ? "new" : l.id);
    setDraft(l === "new" ? blank : toDraft(l));
    setError(undefined);
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      await mutate();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const payload = { ...draft, featuredSku: draft.featuredSku || undefined };
  const save = () =>
    run(async () => {
      if (editing === "new") {
        const r = await api<{ live: Live }>(base, { body: payload });
        setEditing(r.live.id);
      } else {
        await api(`${base}/${editing}`, { method: "PUT", body: payload });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  const act = (path: string, method = "POST") => run(() => api(`${base}/${editing}${path}`, { method, body: method === "POST" ? {} : undefined }));

  if (data && !data.enabled) {
    return (
      <Callout.Root color="amber">
        <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
        <Callout.Text>{settingsHint ?? "ระบบไลฟ์ยังไม่เปิดใช้งาน — ติดต่อร้านเพื่อขอเปิดสิทธิ์"}</Callout.Text>
      </Callout.Root>
    );
  }

  if (editing) {
    const link = cur ? `${origin}/live/${cur.id}` : "";
    const live = cur?.status === "live";
    return (
      <div className={styles.editor}>
        <Flex justify="between" align="center" gap="3" wrap="wrap">
          <Button variant="ghost" onClick={() => setEditing(null)}>← กลับไปรายการ</Button>
          {cur && <Badge color={STATUS[cur.status].color} size="2">{STATUS[cur.status].label}</Badge>}
        </Flex>

        {error && <Callout.Root color="red"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}

        <div className={styles.field}>
          <Text size="2" weight="medium">ชื่อห้องไลฟ์</Text>
          <TextField.Root value={draft.title} maxLength={80} placeholder="เช่น เสื้อโปโลเด็ก ลดพิเศษคืนนี้" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <div className={styles.field}>
          <Text size="2" weight="medium">รายละเอียด (ไม่บังคับ)</Text>
          <TextArea value={draft.description} maxLength={300} rows={2} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </div>

        <div className={styles.field}>
          <Text size="2" weight="medium">ช่องสัญญาณไลฟ์</Text>
          <TextField.Root placeholder="วางลิงก์ไลฟ์ YouTube / Facebook / .m3u8" value={draft.sourceUrl} onChange={(e) => setDraft({ ...draft, sourceUrl: e.target.value })} />
          <Text size="1" color="gray">
            {data?.ingest ? "ถ้าจะไลฟ์ผ่านระบบของร้าน (OBS) ให้เว้นว่างไว้ แล้วดู stream key หลังสร้างห้อง" : "ร้านยังไม่ได้เชื่อมระบบสตรีมของเว็บ — ไลฟ์จาก YouTube/Facebook แล้ววางลิงก์ที่นี่ได้เลย"}
          </Text>
        </div>

        <BasketEditor products={products} draft={draft} setDraft={setDraft} />

        <div className={styles.actions}>
          <Button onClick={save} disabled={busy || !draft.title.trim()}>
            {saved ? <><Check size={14} /> บันทึกแล้ว</> : live ? "อัปเดตตะกร้าให้ผู้ชม" : editing === "new" ? "สร้างห้องไลฟ์" : "บันทึก"}
          </Button>
        </div>

        {cur && (
          <>
            <div className={styles.field}>
              <Text size="2" weight="medium">ลิงก์ให้คนดู</Text>
              <CopyBox value={link} label="ลิงก์ไลฟ์" />
              <Flex gap="2">
                <Button asChild size="1" variant="soft"><a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> เปิดหน้าไลฟ์</a></Button>
              </Flex>
            </div>

            {!draft.sourceUrl && (
              <div className={styles.field}>
                {cur.whipUrl ? (
                  <BrowserBroadcast whipUrl={cur.whipUrl} live={cur.status === "live"} onGoLive={() => act("/start")} />
                ) : (
                  <Text size="1" color="gray">ไลฟ์จากกล้องมือถือ/คอมในหน้านี้ จะใช้ได้เมื่อร้านเชื่อมระบบสตรีมของเว็บแล้ว (ตอนนี้ใช้ลิงก์ YouTube/Facebook แทนได้)</Text>
                )}
              </div>
            )}

            {cur.ingestUrl && !draft.sourceUrl && (
              <div className={styles.field}>
                <Text size="2" weight="medium">ส่งสัญญาณจาก OBS</Text>
                <Text size="1" color="gray">OBS → Settings → Stream → Service เลือก “Custom” แล้วใส่ค่าด้านล่าง</Text>
                <CopyBox value={cur.ingestUrl} label="Server" />
                <CopyBox value={cur.streamKey} label="Stream key" />
                <Button size="1" variant="ghost" color="gray" disabled={busy} onClick={() => act("/reset-key")} style={{ justifySelf: "start" }}><RefreshCw size={13} /> สร้าง stream key ใหม่</Button>
              </div>
            )}

            <div className={styles.actions}>
              {live ? (
                <Button color="red" disabled={busy} onClick={() => act("/end")}><Radio size={14} /> จบไลฟ์</Button>
              ) : (
                <Button color="green" disabled={busy} onClick={() => act("/start")}><Radio size={14} /> {cur.status === "ended" ? "เริ่มไลฟ์อีกครั้ง" : "เริ่มไลฟ์"}</Button>
              )}
              {!live && (
                <AlertDialog.Root>
                  <AlertDialog.Trigger><Button color="red" variant="soft" disabled={busy}><Trash2 size={14} /> ลบห้อง</Button></AlertDialog.Trigger>
                  <AlertDialog.Content maxWidth="400px">
                    <AlertDialog.Title>ลบห้องไลฟ์นี้?</AlertDialog.Title>
                    <AlertDialog.Description size="2">ลิงก์ของห้องนี้จะใช้ไม่ได้อีก</AlertDialog.Description>
                    <Flex gap="3" mt="4" justify="end">
                      <AlertDialog.Cancel><Button variant="soft" color="gray">ยกเลิก</Button></AlertDialog.Cancel>
                      <AlertDialog.Action><Button color="red" onClick={() => run(async () => { await api(`${base}/${editing}`, { method: "DELETE" }); setEditing(null); })}>ลบ</Button></AlertDialog.Action>
                    </Flex>
                  </AlertDialog.Content>
                </AlertDialog.Root>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={styles.list}>
      <Flex justify="between" align="center" gap="3">
        <Text size="2" color="gray">สร้างห้อง ปักตะกร้าสินค้า แล้วเริ่มไลฟ์ — ผู้ชมกด “หยิบ” แล้วสั่งซื้อได้ทันที</Text>
        <Button onClick={() => open("new")}><Plus size={14} /> สร้างห้องไลฟ์</Button>
      </Flex>
      {!data ? (
        <Text color="gray">กำลังโหลด…</Text>
      ) : data.lives.length ? (
        data.lives.map((l) => (
          <div key={l.id} className={styles.row}>
            <div>
              <b>{l.title}</b>
              <small>ตะกร้า {l.basket.length} รายการ</small>
            </div>
            <Badge color={STATUS[l.status].color}>{STATUS[l.status].label}</Badge>
            <Button variant="soft" onClick={() => open(l)}>จัดการ</Button>
          </div>
        ))
      ) : (
        <div className={styles.empty}>ยังไม่มีห้องไลฟ์ — กด “สร้างห้องไลฟ์” เพื่อเริ่ม</div>
      )}
    </div>
  );
}
