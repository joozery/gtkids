"use client";

import NextLink from "next/link";
import { LiveCard, useLiveNow } from "@/components/live/live-cards";
import styles from "@/components/live/live.module.css";

/** แถวไลฟ์สดบนหน้าแรก — แสดงเฉพาะตอนมีคนไลฟ์อยู่ */
export function LiveSection() {
  const lives = useLiveNow().data?.lives ?? [];
  if (!lives.length) return null;
  return (
    <section aria-label="ไลฟ์สด" style={{ marginTop: 24 }}>
      <div className={styles.lhead}>
        <h2><span className={styles.badge}>LIVE</span> กำลังไลฟ์อยู่ตอนนี้</h2>
        <NextLink href="/live" style={{ fontSize: 14 }}>ดูทั้งหมด</NextLink>
      </div>
      <div className={styles.lrow}>
        {lives.map((l) => <LiveCard key={l.id} l={l} />)}
      </div>
    </section>
  );
}
