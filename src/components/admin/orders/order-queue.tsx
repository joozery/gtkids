import { Clock, PackageCheck, PackageOpen, ReceiptText } from "lucide-react";
import type { OrderStatus } from "@/lib/types";
import styles from "./orders.module.css";

const queue: { status: OrderStatus; label: string; hint: string; icon: typeof Clock; tone: string }[] = [
  { status: "payment_review", label: "ตรวจสลิป", hint: "ลูกค้าแนบสลิปแล้ว", icon: ReceiptText, tone: "blue" },
  { status: "paid", label: "รอแพ็ค", hint: "ชำระเงินแล้ว", icon: PackageOpen, tone: "green" },
  { status: "packing", label: "กำลังแพ็ค", hint: "รอใส่เลขพัสดุ", icon: PackageCheck, tone: "indigo" },
  { status: "pending_payment", label: "รอชำระเงิน", hint: "จองสต็อกไว้", icon: Clock, tone: "amber" },
];

/** คิวงานที่ต้องทำ — กดเพื่อกรอง */
export function OrderQueue({ counts, active, onSelect }: { counts?: Record<string, number>; active: string; onSelect: (s: OrderStatus) => void }) {
  return (
    <div className={styles.queue}>
      {queue.map((q) => {
        const n = counts?.[q.status] ?? 0;
        return (
          <button
            key={q.status}
            type="button"
            className={styles.queueCard}
            data-tone={q.tone}
            data-active={active === q.status}
            data-empty={n === 0}
            aria-pressed={active === q.status}
            onClick={() => onSelect(q.status)}
          >
            <span className={styles.queueIcon}><q.icon size={18} aria-hidden /></span>
            <span className={styles.queueBody}>
              <span className={styles.queueLabel}>{q.label}</span>
              <span className={styles.queueHint}>{q.hint}</span>
            </span>
            <span className={styles.queueCount}>{counts ? n : "–"}</span>
          </button>
        );
      })}
    </div>
  );
}
