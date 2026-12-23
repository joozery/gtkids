"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Callout, TextField } from "@radix-ui/themes";
import { ArrowDownToLine, ArrowUpFromLine, Camera, CameraOff, ScanLine, ScanSearch, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import { AdminPageHeader } from "../page-header";
import type { StockItem } from "../stock/types";
import styles from "./scan.module.css";

type Lookup = { type: "sku"; item: StockItem } | { type: "order"; orderNo: string; status: OrderStatus };
type Log = { sku: string; name: string; delta: number; after: number; at: number };
type Mode = "in" | "out" | "check";
type Shown = { lookup: Lookup; mode: Mode; delta?: number };

const MODES: { id: Mode; label: string; hint: string; icon: typeof Camera }[] = [
  { id: "in", label: "รับเข้า", hint: "+1", icon: ArrowDownToLine },
  { id: "out", label: "นำออก", hint: "−1", icon: ArrowUpFromLine },
  { id: "check", label: "ตรวจสอบ", hint: "ดูอย่างเดียว", icon: ScanSearch },
];
const time = (at: number) => new Date(at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const MODE_COLOR = { in: "green", out: "red", check: "blue" } as const;

/**
 * สแกน QR / บาร์โค้ด SKU ด้วยกล้องมือถือ หรือเครื่องสแกน USB (พิมพ์แล้ว Enter)
 * โหมด "รับเข้า" / "นำออก" ปรับสต็อกทันทีทีละ 1 · โหมด "ตรวจ" แค่ดูข้อมูล
 */
export function ScanView() {
  const [mode, setMode] = useState<Mode>("in");
  const [code, setCode] = useState("");
  const [shown, setShown] = useState<Shown>();
  const [error, setError] = useState<string>();
  const [log, setLog] = useState<Log[]>([]);
  const [camera, setCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const last = useRef({ code: "", at: 0 });

  const handle = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value || busy.current) return;
      // กันสแกนซ้ำรัวๆ จากกล้อง (โค้ดเดิมภายใน 1.5 วิ)
      if (value === last.current.code && Date.now() - last.current.at < 1500) return;
      last.current = { code: value, at: Date.now() };
      busy.current = true;
      setError(undefined);
      try {
        const found = await api<Lookup>(`/admin/stock/lookup/${encodeURIComponent(value)}`);
        if (found.type === "sku" && mode !== "check") {
          const delta = mode === "in" ? 1 : -1;
          const res = await api<{ item: StockItem }>(`/admin/stock/${encodeURIComponent(found.item.sku)}/adjust`, {
            body: { delta, reason: "scan" },
          });
          setShown({ lookup: { type: "sku", item: res.item }, mode, delta });
          setLog((l) => [{ sku: res.item.sku, name: res.item.name, delta, after: res.item.stock, at: Date.now() }, ...l].slice(0, 30));
          navigator.vibrate?.(60);
        } else {
          setShown({ lookup: found, mode });
        }
      } catch (e) {
        setError((e as Error).message);
        navigator.vibrate?.([80, 60, 80]);
      } finally {
        busy.current = false;
        setCode("");
        inputRef.current?.focus();
      }
    },
    [mode],
  );

  // กล้อง (โหลดไลบรารีเฉพาะตอนเปิดใช้)
  useEffect(() => {
    if (!camera || !videoRef.current) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (res) => {
          if (res) handle(res.getText());
        });
        if (cancelled) controls.stop();
        else stop = () => controls.stop();
      } catch {
        setError("เปิดกล้องไม่ได้ — อนุญาตการใช้กล้องในเบราว์เซอร์ หรือใช้เครื่องสแกน/พิมพ์รหัสแทน");
        setCamera(false);
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [camera, handle]);
  const result = shown?.lookup;
  const total = log.length;
  const inCount = log.filter((l) => l.delta > 0).length;
  const outCount = total - inCount;

  return (
    <>
      <AdminPageHeader title="สแกน QR / SKU" subtitle="ใช้กล้องมือถือ หรือเครื่องสแกนบาร์โค้ด (ยิงแล้วกด Enter อัตโนมัติ)" />
      <div className={styles.layout}>
        <section className={styles.panel}>
          <div className={styles.modes} role="radiogroup" aria-label="โหมดสแกน">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                className={styles.mode}
                data-mode={m.id}
                data-active={mode === m.id}
                onClick={() => setMode(m.id)}
              >
                <m.icon size={20} aria-hidden />
                <b>{m.label}</b>
                <small>{m.hint}</small>
              </button>
            ))}
          </div>

          <div className={styles.viewport}>
            {camera ? (
              <>
                <video ref={videoRef} muted playsInline />
                <div className={styles.frame} data-mode={mode} aria-hidden>
                  <i /><i /><i /><i />
                  <span className={styles.laser} />
                </div>
              </>
            ) : (
              <div className={styles.placeholder}>
                <ScanLine size={40} aria-hidden />
                กดปุ่มด้านล่างเพื่อเปิดกล้อง
              </div>
            )}
          </div>
          <Button className={styles.camBtn} size="3" style={{ width: "100%" }} variant={camera ? "soft" : "solid"} color={camera ? "gray" : undefined} onClick={() => setCamera((c) => !c)}>
            {camera ? <><CameraOff size={16} /> ปิดกล้อง</> : <><Camera size={16} /> เปิดกล้องสแกน</>}
          </Button>

          <form className={styles.manual} onSubmit={(e) => { e.preventDefault(); handle(code); }}>
            <TextField.Root ref={inputRef} size="3" autoFocus placeholder="พิมพ์หรือยิง SKU / เลขออเดอร์" value={code} onChange={(e) => setCode(e.target.value)}>
              <TextField.Slot><ScanLine size={16} aria-hidden /></TextField.Slot>
              <TextField.Slot><Button size="1" type="submit" color={MODE_COLOR[mode]}>ตกลง</Button></TextField.Slot>
            </TextField.Root>
            <p className={styles.hint}>เครื่องสแกน USB: คลิกที่ช่องนี้แล้วยิงได้เลย</p>
          </form>
          {error && <Callout.Root color="red" size="1" mt="3"><Callout.Text>{error}</Callout.Text></Callout.Root>}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {result?.type === "sku" && shown && (
            <section className={styles.result} data-mode={shown.mode} aria-live="polite">
              <div className={styles.resultTop}>
                <div className={styles.thumb}>
                  {result.item.image && <Image src={result.item.image} alt="" fill sizes="72px" style={{ objectFit: "contain" }} />}
                </div>
                <div className={styles.info}>
                  <NextLink href={`/admin/products/${result.item.productId}`}>{result.item.name}</NextLink>
                  <small>{result.item.color}{result.item.pattern ? ` · ${result.item.pattern}` : ""} · ไซส์ {result.item.size}</small>
                  <small>{result.item.sku}</small>
                </div>
                <div className={styles.stock}>
                  <small>คงเหลือ</small>
                  <b>{result.item.stock}</b>
                </div>
              </div>
              {shown.delta !== undefined && (
                <span className={styles.delta} data-sign={shown.delta > 0 ? "+" : "-"}>
                  {shown.delta > 0 ? "รับเข้า +1" : "นำออก −1"}
                </span>
              )}
              {result.item.stock <= result.item.lowStock && <Badge className={styles.low} color="red" mt="2">สต็อกใกล้หมด</Badge>}
            </section>
          )}
          {result?.type === "order" && shown && (
            <section className={styles.result} data-mode="check">
              <small style={{ color: "var(--gray-11)" }}>ออเดอร์</small>
              <h2 style={{ margin: "2px 0 8px", fontSize: 22 }}><NextLink href={`/admin/orders/${result.orderNo}`}>{result.orderNo}</NextLink></h2>
              <Badge size="2">{orderStatusLabel[result.status]}</Badge>
            </section>
          )}
          {!result && (
            <section className={styles.panel}>
              <div className={styles.empty}>
                <ScanLine size={32} aria-hidden />
                สแกนสินค้าหรือออเดอร์ ผลจะแสดงที่นี่
              </div>
            </section>
          )}

          <section className={styles.panel}>
            <div className={styles.stats}>
              <div className={styles.stat}><small>สแกนแล้ว</small><b>{total}</b></div>
              <div className={styles.stat} data-k="in"><small>รับเข้า</small><b>{inCount}</b></div>
              <div className={styles.stat} data-k="out"><small>นำออก</small><b>{outCount}</b></div>
            </div>
            <div className={styles.logHead}>
              <h2>รายการที่สแกน (รอบนี้)</h2>
              {total > 0 && (
                <Button size="1" variant="ghost" color="gray" onClick={() => setLog([])}><Trash2 size={14} /> ล้าง</Button>
              )}
            </div>
            {total === 0 ? (
              <div className={styles.empty}>ยังไม่มีรายการ</div>
            ) : (
              <ul className={styles.logList}>
                {log.map((l) => (
                  <li key={l.at} className={styles.logItem}>
                    <span className={styles.logName}><b>{l.name}</b><small>{l.sku} · {time(l.at)}</small></span>
                    <span className={styles.logAfter}>
                      <Badge color={l.delta > 0 ? "green" : "red"}>{l.delta > 0 ? "+1" : "−1"}</Badge>
                      <span>→ {l.after}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
