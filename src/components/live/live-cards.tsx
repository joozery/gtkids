"use client";

import NextLink from "next/link";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import styles from "./live.module.css";

export type LiveItem = { id: string; title: string; hostName: string; image: string; items: number };

export function useLiveNow() {
  return useSWR<{ enabled: boolean; lives: LiveItem[] }>("/lives", swrFetcher, { refreshInterval: 15_000, revalidateOnFocus: false });
}

export function LiveCard({ l }: { l: LiveItem }) {
  return (
    <NextLink href={`/live/${l.id}`} className={styles.lcard}>
      <span className={styles.badge}>LIVE</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
      {l.image && <img src={l.image} alt="" loading="lazy" />}
      <span className={styles.lcardInfo}>
        <b>{l.title}</b>
        <small>{l.hostName} · {l.items} สินค้า</small>
      </span>
    </NextLink>
  );
}
