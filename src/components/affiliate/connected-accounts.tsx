"use client";

import { Badge, Button, Flex } from "@radix-ui/themes";
import { Check } from "lucide-react";
import { useProviders } from "@/components/auth/oauth-buttons";
import styles from "./portal.module.css";

const PROVIDER_LABEL = { line: "LINE", google: "Google" } as const;

export function ConnectedAccounts({ providers, hasPassword }: { providers: string[]; hasPassword: boolean }) {
  const enabled = useProviders();
  const available = (["line", "google"] as const).filter((p) => enabled?.[p]);
  if (!providers.length && !available.length) return null;
  return (
    <div className={styles.card}>
      <h2>บัญชีสำหรับเข้าสู่ระบบ</h2>
      <p>ผูกบัญชี LINE หรือ Google เพื่อเข้าสู่ระบบได้โดยไม่ต้องจำรหัสผ่าน{hasPassword ? "" : " (ตอนนี้บัญชีนี้ยังไม่มีรหัสผ่าน)"}</p>
      <Flex gap="2" wrap="wrap">
        {available.map((p) =>
          providers.includes(p) ? (
            <Badge key={p} color="green" size="2"><Check size={14} /> เชื่อม {PROVIDER_LABEL[p]} แล้ว</Badge>
          ) : (
            <Button key={p} asChild variant="soft"><a href={`/api/auth/${p}/start?intent=affiliate-link`}>เชื่อมบัญชี {PROVIDER_LABEL[p]}</a></Button>
          ),
        )}
      </Flex>
    </div>
  );
}
