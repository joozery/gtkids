"use client";

import { useEffect, useState } from "react";

/** นับถอยหลังถึงเวลาที่กำหนด (mm:ss หรือ h:mm:ss) */
export function Countdown({ to, onDone }: { to: string; onDone?: () => void }) {
  const target = Date.parse(to);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const left = now === null ? null : Math.max(0, target - now);
  useEffect(() => {
    if (left === 0) onDone?.();
  }, [left, onDone]);

  if (left === null) return <span>--:--</span>;
  const s = Math.floor(left / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`}</span>;
}
