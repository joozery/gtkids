import { AlertTriangle, Boxes, PackageX, Tags } from "lucide-react";
import type { StockFilter } from "./stock-utils";
import styles from "./stock.module.css";

type Props = {
  skuCount: number;
  units: number;
  low: number;
  out: number;
  filter: StockFilter;
  onFilter: (f: StockFilter) => void;
};

/** การ์ดสรุป — กดการ์ด "ต้องเติม"/"หมด" เพื่อกรองรายการ */
export function StockStats({ skuCount, units, low, out, filter, onFilter }: Props) {
  const cards = [
    { key: "all" as const, label: "SKU ทั้งหมด", value: skuCount, sub: `${units.toLocaleString("th-TH")} ชิ้นในคลัง`, icon: Tags, tone: "brand" },
    { key: "low" as const, label: "ต้องเติมสต็อก", value: low, sub: "ถึงจุดเตือนแล้ว", icon: AlertTriangle, tone: "amber" },
    { key: "out" as const, label: "หมดสต็อก", value: out, sub: "ลูกค้าสั่งไม่ได้", icon: PackageX, tone: "red" },
  ];
  return (
    <div className={styles.stats}>
      {cards.map((c) => (
        <button
          key={c.key}
          type="button"
          className={styles.stat}
          data-tone={c.tone}
          data-active={filter === c.key}
          aria-pressed={filter === c.key}
          onClick={() => onFilter(c.key)}
        >
          <span className={styles.statIcon}><c.icon size={18} aria-hidden /></span>
          <span className={styles.statBody}>
            <span className={styles.statLabel}>{c.label}</span>
            <span className={styles.statValue}>{c.value.toLocaleString("th-TH")}</span>
            <span className={styles.statSub}>{c.sub}</span>
          </span>
        </button>
      ))}
      <div className={styles.statHint}>
        <Boxes size={16} aria-hidden />
        <span>สต็อกตัดทันทีเมื่อลูกค้าสั่ง (จองไว้ระหว่างรอชำระ) และคืนอัตโนมัติถ้าไม่ชำระ</span>
      </div>
    </div>
  );
}
