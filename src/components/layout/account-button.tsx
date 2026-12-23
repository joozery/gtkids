"use client";

import NextLink from "next/link";
import useSWR from "swr";
import { IconButton } from "@radix-ui/themes";
import { User } from "lucide-react";
import { swrFetcher } from "@/lib/api";

/** ไอคอนบัญชีบนหัวเว็บ — ล็อกอินแล้วแสดงรูปโปรไฟล์ ไปหน้า "บัญชีของฉัน" (ยังไม่ล็อกอินไปหน้าเข้าสู่ระบบ) */
export function AccountButton() {
  const { data } = useSWR<{ customer: { name: string; picture: string | null } | null }>("/me", swrFetcher, { revalidateOnFocus: false });
  const c = data?.customer;
  return (
    <IconButton asChild variant="ghost" color="gray" highContrast aria-label={c ? `บัญชีของ ${c.name}` : "เข้าสู่ระบบ"}>
      <NextLink href={c ? "/account" : "/login"}>
        {c?.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- รูปโปรไฟล์จากผู้ให้บริการภายนอก
          <img src={c.picture} alt="" width={26} height={26} style={{ borderRadius: "50%", objectFit: "cover" }} referrerPolicy="no-referrer" />
        ) : (
          <User size={20} />
        )}
      </NextLink>
    </IconButton>
  );
}
