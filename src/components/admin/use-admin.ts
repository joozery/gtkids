"use client";

import useSWR, { type SWRConfiguration } from "swr";
import { swrFetcher } from "@/lib/api";

/** GET /api/admin/... ด้วย SWR */
export function useAdmin<T>(path: string | null, config?: SWRConfiguration<T>) {
  return useSWR<T>(path ? `/admin${path}` : null, swrFetcher, config);
}

export type AdminUser = { id: string; username: string; name: string; role: "owner" | "staff" };
