import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import type { AffiliateRate, CommissionState } from "@/lib/affiliate";

export type Stats = Record<CommissionState, { orders: number; amount: number }> & { sales: number };
export type Me = {
  affiliate: { id: string; name: string; code: string; username?: string; providers: string[]; hasPassword: boolean; payout: { method: "promptpay" | "bank"; bankName: string; accountName: string; accountNo: string } | null };
  enabled: boolean;
  windowDays: number;
  effectiveRate: AffiliateRate;
  stats: Stats;
};
export type Orders = {
  orders: { orderNo: string; createdAt: string; subtotal: number; items: number; commission: number; state: CommissionState }[];
  payouts: { id: string; amount: number; orders: number; at: string }[];
};


export const dt = (s: string) => new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });

export const useAffiliateMe = () => useSWR<Me>("/affiliate/me", swrFetcher, { revalidateOnFocus: true });
export const useAffiliateOrders = (enabled: boolean) => useSWR<Orders>(enabled ? "/affiliate/orders" : null, swrFetcher);
