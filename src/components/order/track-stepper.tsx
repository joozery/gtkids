import { Check, CreditCard, FileSearch, Home, Package, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import styles from "./track.module.css";

const FLOW: { status: OrderStatus; icon: LucideIcon; short: string }[] = [
  { status: "pending_payment", icon: CreditCard, short: "รอชำระเงิน" },
  { status: "payment_review", icon: FileSearch, short: "ตรวจสลิป" },
  { status: "paid", icon: ShieldCheck, short: "ชำระแล้ว" },
  { status: "packing", icon: Package, short: "แพ็คสินค้า" },
  { status: "shipped", icon: Truck, short: "จัดส่งแล้ว" },
  { status: "delivered", icon: Home, short: "ได้รับสินค้า" },
];

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

type History = { status: OrderStatus; at: string; note?: string }[];

/** ไทม์ไลน์สถานะ: แนวนอนบนจอกว้าง, แนวตั้งบนมือถือ */
export function TrackStepper({ status, history, cod = false }: { status: OrderStatus; history: History; cod?: boolean }) {
  if (status === "cancelled" || status === "expired") {
    const last = history.at(-1);
    return (
      <div className={styles.failed} role="status">
        <b>{orderStatusLabel[status]}</b>
        {last?.note && <span>{last.note}</span>}
        {last && <small>{fmt(last.at)}</small>}
      </div>
    );
  }
  // เก็บเงินปลายทางไม่มีขั้นรอชำระ/ตรวจสลิป
  const flow = cod ? FLOW.slice(2).map((s) => (s.status === "paid" ? { ...s, short: "ยืนยันแล้ว" } : s)) : FLOW;
  const current = flow.findIndex((s) => s.status === status);
  return (
    <ol className={styles.stepper}>
      {flow.map((s, i) => {
        const at = [...history].reverse().find((h) => h.status === s.status)?.at;
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s.status} className={styles.stepItem} data-state={state} aria-current={state === "current" ? "step" : undefined}>
            <span className={styles.stepDot}>
              {state === "done" ? <Check size={16} aria-hidden /> : <s.icon size={16} aria-hidden />}
            </span>
            <span className={styles.stepText}>
              <b>{s.short}</b>
              {at && <small>{fmt(at)}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
