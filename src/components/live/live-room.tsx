"use client";

import { useCallback, useEffect, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Check, ChevronDown, ChevronUp, Share2, ShoppingBag, ShoppingCart, X } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { captureRef } from "@/lib/ref";
import { useCart, useCartActions } from "@/providers/cart-provider";
import { LivePlayer, type Playback } from "./live-player";
import styles from "./live.module.css";

type Line = { sku: string; slug: string; name: string; image: string; color: string; pattern?: string; size: string; price: number; qty: number };
type Live = {
  id: string;
  title: string;
  description: string;
  hostName: string;
  refCode: string | null;
  status: "idle" | "live" | "ended";
  playback: Playback;
  featuredSku: string | null;
  lines: Line[];
  missing: number;
};

const vText = (l: Line) => `${l.color}${l.pattern ? `/${l.pattern}` : ""} · ไซส์ ${l.size}${l.qty > 1 ? ` · ${l.qty} ชิ้น` : ""}`;

/** หน้าดูไลฟ์สไตล์ TikTok Live — วิดีโอเต็มจอ สินค้าที่ปักลอยด้านล่าง ดึงข้อมูลทุก 5 วินาที */
export function LiveRoom({ id }: { id: string }) {
  const router = useRouter();
  const { data, error } = useSWR<{ live: Live }>(`/lives/${id}`, swrFetcher, { refreshInterval: 5000 });
  const others = useSWR<{ lives: { id: string }[] }>("/lives", swrFetcher, { refreshInterval: 15_000 }).data?.lives ?? [];
  const live = data?.live;
  const { count } = useCart();
  const { add, remove } = useCartActions();
  const [sheet, setSheet] = useState(false);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState("");

  // ผู้ชมที่เข้าห้องของนายหน้า → นับเป็นลูกค้าของนายหน้าคนนั้น (กลไกเดียวกับลิงก์นายหน้า)
  const refCode = live?.refCode;
  useEffect(() => {
    if (refCode) captureRef(refCode);
  }, [refCode]);

  // ล็อกการเลื่อนของหน้าเว็บด้านหลัง
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const flash = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 1800);
  }, []);

  const close = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const idx = others.findIndex((l) => l.id === id);
  const go = (d: number) => {
    if (others.length < 2) return;
    router.replace(`/live/${others[(idx + d + others.length) % others.length].id}`);
  };

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: live?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        flash("คัดลอกลิงก์แล้ว");
      }
    } catch {
      // ผู้ใช้ยกเลิกการแชร์
    }
  }

  if (error) {
    return (
      <div className={styles.tk}>
        <div className={styles.frame}>
          <div className={styles.idle}>
            <b>ไม่พบห้องไลฟ์นี้</b>
            <small>ห้องอาจถูกลบ หรือระบบไลฟ์ปิดอยู่</small>
            <NextLink href="/products" className={styles.buy} style={{ display: "grid", placeContent: "center", textDecoration: "none", justifySelf: "center", marginTop: 8 }}>ดูสินค้าทั้งหมด</NextLink>
          </div>
          <div className={styles.topBar}><span className={styles.sp} /><button type="button" className={styles.circle} aria-label="ปิด" onClick={close}><X size={20} /></button></div>
        </div>
      </div>
    );
  }
  if (!live) {
    return <div className={styles.tk}><div className={styles.frame}><div className={styles.idle}><small>กำลังโหลด…</small></div></div></div>;
  }

  const lines = [...live.lines].sort((a, b) => Number(b.sku === live.featuredSku) - Number(a.sku === live.featuredSku));
  const pinned = lines[0];
  const total = live.lines.reduce((n, l) => n + l.price * l.qty, 0);

  const addOne = (l: Line) => {
    const { qty, ...item } = l;
    remove(l.sku); // ลบก่อนเพิ่ม — กดซ้ำจำนวนไม่ทบ
    add(item, qty);
    setAdded((a) => ({ ...a, [l.sku]: true }));
    setTimeout(() => setAdded((a) => ({ ...a, [l.sku]: false })), 1800);
  };
  const addAll = () => {
    live.lines.forEach(addOne);
    flash("ใส่ตะกร้าครบแล้ว");
  };

  return (
    <div className={styles.tk}>
      <div className={styles.frame}>
        <div className={styles.stage}>
          {live.status === "live" && live.playback ? (
            <LivePlayer key={live.playback.src} playback={live.playback} />
          ) : (
            <div className={styles.idle}>
              {live.status === "ended" ? (
                <>
                  <b>ไลฟ์จบแล้ว</b>
                  <small>ขอบคุณที่ติดตาม สินค้าในตะกร้ายังสั่งซื้อได้</small>
                </>
              ) : live.status === "idle" ? (
                <>
                  <b>ยังไม่เริ่มไลฟ์</b>
                  <small>หน้านี้จะเริ่มเล่นอัตโนมัติเมื่อเริ่มไลฟ์</small>
                </>
              ) : (
                <>
                  <b>กำลังไลฟ์อยู่</b>
                  <small>ยังไม่มีช่องสัญญาณให้ดูในหน้านี้</small>
                </>
              )}
            </div>
          )}
        </div>
        <div className={`${styles.shade} ${styles.shadeTop}`} />
        <div className={`${styles.shade} ${styles.shadeBot}`} />

        <div className={styles.topBar}>
          <div className={styles.hostPill}>
            <span className={styles.hostDot}>{live.hostName.slice(0, 1).toUpperCase()}</span>
            <div style={{ minWidth: 0 }}>
              <b>{live.hostName}</b>
              <small>{live.status === "live" ? "กำลังไลฟ์" : live.status === "ended" ? "ไลฟ์จบแล้ว" : "ยังไม่เริ่ม"}</small>
            </div>
          </div>
          {live.status === "live" ? <span className={styles.badge}>LIVE</span> : <span className={styles.badge} data-tone="gray">{live.status === "ended" ? "จบแล้ว" : "เร็วๆ นี้"}</span>}
          <span className={styles.sp} />
          <button type="button" className={styles.circle} aria-label="ปิดไลฟ์" onClick={close}><X size={20} /></button>
        </div>

        {toast && <div className={styles.toast} role="status">{toast}</div>}

        <div className={styles.rail}>
          {others.length > 1 && (
            <>
              <button type="button" className={styles.railBtn} aria-label="ไลฟ์ก่อนหน้า" onClick={() => go(-1)}><span className={styles.circle}><ChevronUp size={22} /></span></button>
              <button type="button" className={styles.railBtn} aria-label="ไลฟ์ถัดไป" onClick={() => go(1)}><span className={styles.circle}><ChevronDown size={22} /></span></button>
            </>
          )}
          <button type="button" className={styles.railBtn} aria-label="แชร์" onClick={share}><span className={styles.circle}><Share2 size={21} /></span>แชร์</button>
          <NextLink href="/cart" className={styles.railBtn} aria-label={`ตะกร้า ${count} ชิ้น`}>
            <span className={styles.circle}><ShoppingCart size={21} /></span>
            {count > 0 && <span className={styles.count}>{count}</span>}
            ตะกร้า
          </NextLink>
          <button type="button" className={styles.railBtn} aria-label="ดูสินค้าในไลฟ์" onClick={() => setSheet(true)}>
            <span className={styles.circle} style={{ background: "#fe2c55" }}><ShoppingBag size={21} /></span>
            {live.lines.length > 0 && <span className={styles.count} style={{ background: "#fff", color: "#fe2c55" }}>{live.lines.length}</span>}
            สินค้า
          </button>
        </div>

        <div className={styles.caption}>
          <h1>{live.title}</h1>
          {live.description && <p>{live.description}</p>}
        </div>

        {pinned ? (
          <div className={styles.pin}>
            <div className={styles.pinThumbWrap}>
              {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
              {pinned.image ? <img src={pinned.image} alt="" className={styles.pinThumb} /> : <span className={styles.pinThumb} style={{ display: "block" }} />}
              <span className={styles.pinNo}>{pinned.sku === live.featuredSku ? "กำลังโชว์" : "1"}</span>
            </div>
            <div className={styles.pinInfo}>
              <b>{pinned.name}</b>
              <small>{vText(pinned)}</small>
              <span className={styles.pinPrice}>{formatPrice(pinned.price * pinned.qty)}</span>
            </div>
            <button type="button" className={styles.buy} onClick={() => { addOne(pinned); router.push("/cart"); }}>ซื้อเลย</button>
          </div>
        ) : (
          <div className={`${styles.pin} ${styles.bagOnly}`}><small style={{ color: "#6b6b76" }}>ยังไม่มีสินค้าที่ปักไว้ รอผู้ไลฟ์ปักตะกร้านะคะ</small></div>
        )}

        {sheet && (
          <>
            <button type="button" className={styles.backdrop} aria-label="ปิดรายการสินค้า" onClick={() => setSheet(false)} />
            <div className={styles.sheet} role="dialog" aria-label="สินค้าในไลฟ์">
              <div className={styles.sheetHead}>
                <b>สินค้าในไลฟ์ ({live.lines.length}){live.lines.length > 0 && <span style={{ fontWeight: 400, color: "#6b6b76", fontSize: 13 }}> · รวม {formatPrice(total)}</span>}</b>
                <button type="button" className={styles.iconBtn} aria-label="ปิด" onClick={() => setSheet(false)}><X size={20} /></button>
              </div>
              {lines.length ? (
                <div className={styles.items}>
                  {lines.map((l) => (
                    <div key={l.sku} className={styles.item} data-featured={l.sku === live.featuredSku}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
                      {l.image ? <img src={l.image} alt="" loading="lazy" /> : <span className={styles.thumb} />}
                      <div className={styles.itemInfo}>
                        {l.sku === live.featuredSku && <span className={styles.tag}>กำลังโชว์</span>}
                        <b>{l.name}</b>
                        <small>{vText(l)}</small>
                        <span className={styles.price}>{formatPrice(l.price * l.qty)}</span>
                      </div>
                      <button type="button" className={styles.addBtn} data-done={added[l.sku] ? "true" : "false"} onClick={() => addOne(l)}>
                        {added[l.sku] ? <Check size={16} /> : "หยิบ"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.empty}>ยังไม่มีสินค้าที่ปักไว้</div>
              )}
              {live.missing > 0 && <div style={{ padding: "0 16px 6px", fontSize: 12, color: "#6b6b76" }}>บางรายการหมดหรือเลิกขายแล้ว</div>}
              {live.lines.length > 0 && (
                <div className={styles.sheetFoot}>
                  <button type="button" className={styles.ghost} onClick={addAll}>ใส่ทั้งหมดลงตะกร้า</button>
                  <NextLink href="/cart" className={styles.primary}>ไปชำระเงิน{count ? ` (${count})` : ""}</NextLink>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
