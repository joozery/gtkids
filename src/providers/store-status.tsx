"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import type { PublicSettings } from "@/lib/types";

/** สถานะร้าน (เปิด/ปิด ค่าส่ง ช่องทางชำระเงิน) แบบสด */
export function useStoreSettings() {
  const { data, error, isLoading } = useSWR<PublicSettings>("/store", swrFetcher, {
    refreshInterval: 60_000,
    revalidateOnFocus: true,
  });
  return { settings: data, error, isLoading };
}
