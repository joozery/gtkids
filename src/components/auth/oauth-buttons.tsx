"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import styles from "./auth.module.css";

type Intent = "customer" | "affiliate-login" | "affiliate-link" | "affiliate-join";

/** โลโก้ LINE จาก thesvg.org (icons/line) — เติมสีด้วย currentColor ให้เป็นขาวบนปุ่มเขียว */
const LineLogo = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="currentColor">
    <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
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
