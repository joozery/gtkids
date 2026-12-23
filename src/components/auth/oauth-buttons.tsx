"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import styles from "./auth.module.css";

type Intent = "customer" | "affiliate-login" | "affiliate-link" | "affiliate-join";

const LineLogo = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="currentColor">
    <path d="M12 2C6.48 2 2 5.58 2 10c0 3.95 3.55 7.26 8.35 7.9.33.07.77.22.88.5.1.26.07.65.03.9l-.14.85c-.04.26-.2 1 .88.55 1.08-.45 5.8-3.42 7.92-5.86C21.4 13.2 22 11.66 22 10c0-4.42-4.48-8-10-8z" />
  </svg>
);
const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
    <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

/** ปุ่ม "เข้าสู่ระบบด้วย LINE / Google" — แสดงเฉพาะบริการที่ร้านตั้งค่าไว้แล้ว */
export function OAuthButtons({ intent, next, token, verb = "เข้าสู่ระบบ" }: { intent: Intent; next?: string; token?: string; verb?: string }) {
  const { data } = useSWR<{ line: boolean; google: boolean }>("/auth/providers", swrFetcher, { revalidateOnFocus: false });
  if (!data || (!data.line && !data.google)) return null;
  const href = (p: string) => {
    const q = new URLSearchParams({ intent });
    if (next) q.set("next", next);
    if (token) q.set("token", token);
    return `/api/auth/${p}/start?${q}`;
  };
  return (
    <div className={styles.buttons}>
      {data.line && (
        <a href={href("line")} className={`${styles.btn} ${styles.line}`}><LineLogo />{verb}ด้วย LINE</a>
      )}
      {data.google && (
        <a href={href("google")} className={`${styles.btn} ${styles.google}`}><GoogleLogo />{verb}ด้วย Google</a>
      )}
    </div>
  );
}

export function useProviders() {
  return useSWR<{ line: boolean; google: boolean }>("/auth/providers", swrFetcher, { revalidateOnFocus: false }).data;
}
