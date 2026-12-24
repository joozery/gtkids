"use client";

import { Callout } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import type { useAffiliateMe } from "./use-affiliate";

export function Notices({ me }: { me: ReturnType<typeof useAffiliateMe> }) {
  const d = me.data;
  return (
    <>
      {me.error && !(me.error instanceof ApiClientError && me.error.status === 401) && (
        <Callout.Root color="red"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{me.error.message}</Callout.Text></Callout.Root>
      )}
      {d && !d.enabled && (
        <Callout.Root color="amber">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>ขณะนี้ร้านปิดระบบนายหน้าชั่วคราว — ออเดอร์ที่สั่งผ่านลิงก์ของคุณตอนนี้จะไม่นับค่าคอม</Callout.Text>
        </Callout.Root>
      )}
    </>
  );
}

