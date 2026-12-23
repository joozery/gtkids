"use client";

import NextLink from "next/link";
import { useState } from "react";
import { ArrowRight, Ruler, Shirt, StretchVertical, UserRound } from "lucide-react";
import { matchSizeRow } from "@/lib/size-match";
import type { SizeChart } from "@/lib/types";
import styles from "./size-page.module.css";

const STEPS = [
  { icon: UserRound, title: "ให้น้องยืนตรง", text: "ชิดผนัง เท้าชิดกัน ไม่สวมรองเท้า" },
  { icon: StretchVertical, title: "วัดจากพื้นถึงศีรษะ", text: "ใช้ไม้บรรทัดหรือหนังสือวางแนบศีรษะ แล้วทำเครื่องหมาย" },
  { icon: Shirt, title: "เลือกไซส์", text: "เลือกไซส์ที่ครอบคลุมส่วนสูง ถ้าอยู่รอยต่อ แนะนำไซส์ใหญ่กว่า" },
];

export function SizeGuideView({ chart }: { chart: SizeChart }) {
  const [height, setHeight] = useState("");
  const heightCol = chart.columns.findIndex((c) => c.includes("ส่วนสูง"));
  const match = matchSizeRow(chart, Number(height));

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroHead}>
          <span className={styles.heroIcon}><Ruler size={26} aria-hidden /></span>
          <div>
            <h1>ตารางเทียบไซส์</h1>
            <p>บอกส่วนสูงน้อง เราช่วยเลือกไซส์ที่พอดีให้</p>
          </div>
        </div>
        {heightCol >= 0 && (
          <div className={styles.finder}>
            <label className={styles.heightField}>
              <span>ส่วนสูงของน้อง</span>
              <span className={styles.inputRow}>
                <input type="number" inputMode="numeric" min={40} max={200} placeholder="เช่น 105" value={height} onChange={(e) => setHeight(e.target.value)} />
                <b>ซม.</b>
              </span>
            </label>
            <div className={styles.answer} data-found={match >= 0} aria-live="polite">
              {match >= 0 ? (
                <>
                  <small>ไซส์ที่แนะนำ</small>
                  <strong>{chart.rows[match][0]}</strong>
                </>
              ) : (
                <small>กรอกส่วนสูงเพื่อดูไซส์ที่แนะนำ</small>
              )}
            </div>
          </div>
        )}
      </section>

      <section className={styles.block}>
        <h2>ตารางไซส์ทั้งหมด</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>{chart.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {chart.rows.map((row, i) => (
                <tr key={i} data-active={i === match || undefined}>
                  {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chart.note && <p className={styles.note}>* {chart.note}</p>}
      </section>

      <section className={styles.block}>
        <h2>วิธีวัดส่วนสูง</h2>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className={styles.stepIcon}><s.icon size={22} aria-hidden /></span>
              <b>{i + 1}. {s.title}</b>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.cta}>
        <div>
          <b>พร้อมเลือกชุดให้น้องแล้วใช่ไหม</b>
          <span>ไซส์ไม่พอดี ติดต่อร้านเพื่อสอบถามหรือขอเปลี่ยนได้</span>
        </div>
        <NextLink href="/products" className={styles.ctaBtn}>เลือกซื้อสินค้า <ArrowRight size={16} aria-hidden /></NextLink>
      </div>
    </>
  );
}
