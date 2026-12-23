"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Ruler } from "lucide-react";
import { matchSizeRow } from "@/lib/size-match";
import type { SizeChart } from "@/lib/types";
import styles from "./size-guide.module.css";

/** การ์ดไซส์ + ช่องกรอกส่วนสูงเพื่อไฮไลต์ไซส์ที่แนะนำ */
export function SizeFinder({ chart }: { chart: SizeChart }) {
  const [height, setHeight] = useState("");
  const heightCol = chart.columns.findIndex((c) => c.includes("ส่วนสูง"));
  const h = Number(height);

  const match = matchSizeRow(chart, h);

  // มือถือ: เลื่อนแถบการ์ดไปที่ไซส์ที่แนะนำ (เลื่อนแนวนอนเท่านั้น ไม่ขยับทั้งหน้า)
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const tile = match >= 0 ? (list?.children[match] as HTMLElement | undefined) : undefined;
    if (!list || !tile || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: tile.offsetLeft - list.offsetLeft - 8, behavior: "smooth" });
  }, [match]);

  // ลูกศรเลื่อน: แสดงเฉพาะทิศที่ยังเลื่อนต่อได้
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      setCanPrev(list.scrollLeft > 4);
      setCanNext(list.scrollLeft + list.clientWidth < list.scrollWidth - 4);
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);
  const scrollByPage = (dir: 1 | -1) => {
    const list = listRef.current;
    if (list) list.scrollBy({ left: dir * list.clientWidth * 0.8, behavior: "smooth" });
  };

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

      <div className={styles.tilesWrap}>
      {canPrev && (
        <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} onClick={() => scrollByPage(-1)} aria-label="ไซส์ก่อนหน้า">
          <ChevronLeft size={18} aria-hidden />
        </button>
      )}
      {canNext && (
        <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} onClick={() => scrollByPage(1)} aria-label="ไซส์ถัดไป">
          <ChevronRight size={18} aria-hidden />
        </button>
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
    </div>
  );
}
