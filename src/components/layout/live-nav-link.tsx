"use client";

import NextLink from "next/link";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import styles from "./header.module.css";

/** ป้าย LIVE บนหัวเว็บ — แสดงเฉพาะตอนมีไลฟ์อยู่ */
export function LiveNavLink() {
  const { data } = useSWR<{ lives: { id: string }[] }>("/lives", swrFetcher, { refreshInterval: 30_000, revalidateOnFocus: false });
  const lives = data?.lives ?? [];
  if (!lives.length) return null;
  return (
    <NextLink href={lives.length === 1 ? `/live/${lives[0].id}` : "/live"} className={styles.liveLink} aria-label="กำลังไลฟ์สด ดูเลย">
      <span /> LIVE
    </NextLink>
  );
}
