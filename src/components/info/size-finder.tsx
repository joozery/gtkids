"use client";

import { useEffect, useRef, useState } from "react";
import { Ruler } from "lucide-react";
import type { SizeChart } from "@/lib/types";
import styles from "./size-guide.module.css";

/** แยกช่วงตัวเลข เช่น "80–90" / "80-90" → [80, 90] */
function parseRange(v: string): [number, number] | null {
  const m = v.match(/(\d+(?:\.\d+)?)\s*[–\-~ถึง]+\s*(\d+(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** การ์ดไซส์ + ช่องกรอกส่วนสูงเพื่อไฮไลต์ไซส์ที่แนะนำ */
export function SizeFinder({ chart }: { chart: SizeChart }) {
  const [height, setHeight] = useState("");
  const heightCol = chart.columns.findIndex((c) => c.includes("ส่วนสูง"));
  const h = Number(height);

  // ไซส์ที่ส่วนสูงอยู่ในช่วง — ถ้าอยู่ตรงรอยต่อพอดีเลือกไซส์ใหญ่กว่า
  let match = -1;
  if (heightCol >= 0 && h > 0) {
    chart.rows.forEach((r, i) => {
      const range = parseRange(r[heightCol] ?? "");
      if (range && h >= range[0] && h <= range[1]) match = i;
    });
    if (match === -1) {
      const last = parseRange(chart.rows.at(-1)?.[heightCol] ?? "");
      const first = parseRange(chart.rows[0]?.[heightCol] ?? "");
      if (last && h > last[1]) match = chart.rows.length - 1;
      else if (first && h < first[0]) match = 0;
    }
  }

  // มือถือ: เลื่อนแถบการ์ดไปที่ไซส์ที่แนะนำ (เลื่อนแนวนอนเท่านั้น ไม่ขยับทั้งหน้า)
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const tile = match >= 0 ? (list?.children[match] as HTMLElement | undefined) : undefined;
    if (!list || !tile || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: tile.offsetLeft - list.offsetLeft - 8, behavior: "smooth" });
  }, [match]);

  return (
    <div className={styles.finder}>
      {heightCol >= 0 && (
        <label className={styles.heightInput}>
          <Ruler size={18} aria-hidden />
          <span>ส่วนสูงน้อง</span>
          <input
            type="number"
            inputMode="numeric"
            min={40}
            max={200}
            placeholder="เช่น 105"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
          <span>ซม.</span>
        </label>
      )}
      {match >= 0 && (
        <p className={styles.result} aria-live="polite">
          แนะนำไซส์ <b>{chart.rows[match][0]}</b>
        </p>
      )}

      <ul ref={listRef} className={styles.tiles}>
        {chart.rows.map((row, i) => (
          <li key={i} className={styles.tile} data-active={i === match || undefined}>
            <span className={styles.tileLabel}>{chart.columns[0]}</span>
            <span className={styles.tileSize}>{row[0]}</span>
            <dl className={styles.tileMeta}>
              {chart.columns.slice(1).map((c, j) => (
                <div key={c}>
                  <dt>{c.replace(/\s*\(.*\)/, "")}</dt>
                  <dd>
                    {row[j + 1]}
                    {/\((.+)\)/.test(c) && <small> {c.match(/\((.+)\)/)![1]}</small>}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
