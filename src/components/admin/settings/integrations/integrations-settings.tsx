"use client";

import { Badge, Callout, Code } from "@radix-ui/themes";
import { AlertCircle, HardDrive } from "lucide-react";
import { useAdmin, type AdminUser } from "../../use-admin";
import { Hint, LoadError, Loading, ReadOnlyNote, SectionHead, SettingsCard } from "../settings-ui";
import { LineCard } from "./line-card";
import { MetaCard } from "./meta-card";
import { Slip2GoCard } from "./slip2go-card";
import type { IntegrationsRes } from "./types";
import styles from "../settings.module.css";

export function IntegrationsSettings() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, error, mutate, isValidating } = useAdmin<IntegrationsRes>("/integrations", { revalidateOnFocus: false });
  const owner = me?.user.role === "owner";

  return (
    <>
      <SectionHead title="การเชื่อมต่อ" description="ตั้งค่า LINE, Facebook / Instagram และตรวจสลิป (Slip2Go) ได้จากที่นี่ ไม่ต้องแก้ไฟล์ .env — ค่าลับถูกเข้ารหัสก่อนเก็บ และไม่แสดงเต็มอีก" />
      {!data ? (
        error ? <LoadError message={error.message} retry={() => mutate()} retrying={isValidating} /> : <Loading />
      ) : (
        <div className={styles.stack}>
          {!owner && <ReadOnlyNote />}
          {!data.canEncrypt && (
            <Callout.Root color="red">
              <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
              <Callout.Text>ต้องตั้ง <Code>SESSION_SECRET</Code> ใน .env ก่อน จึงจะบันทึก token / secret ได้ (ใช้เข้ารหัสข้อมูลลับ)</Callout.Text>
            </Callout.Root>
          )}
          <LineCard data={data.line} owner={owner} onSaved={() => mutate()} />
          <MetaCard data={data.meta} owner={owner} onSaved={() => mutate()} />
          <Slip2GoCard data={data.slip2go} owner={owner} onSaved={() => mutate()} />
          <SettingsCard
            icon={HardDrive}
            title="พื้นที่เก็บรูป (Cloudflare R2)"
            description="รูปสินค้าและสลิปโอนเงิน"
            action={<Badge color={data.r2 ? "green" : "amber"}>{data.r2 ? "เชื่อมต่อแล้ว" : "ใช้ที่เก็บในเครื่อง"}</Badge>}
          >
            <Hint>ตั้งค่าในไฟล์ .env บนเซิร์ฟเวอร์ (ดู .env.example){data.r2 ? "" : " — ที่เก็บในเครื่องเหมาะกับตอนพัฒนาเท่านั้น"}</Hint>
          </SettingsCard>
        </div>
      )}
    </>
  );
}
