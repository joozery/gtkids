"use client";

import { Badge, Flex, Switch, Text, Button } from "@radix-ui/themes";
import { ScanLine } from "lucide-react";
import { api } from "@/lib/api";
import { Hint, Note, SettingsCard } from "../settings-ui";
import { FieldLabel, PlainField, ProviderActions, SecretField, UpdatedBy } from "./fields";
import type { IntegrationsRes } from "./types";
import { useProviderForm } from "./use-provider-form";
import styles from "../settings.module.css";

export function Slip2GoCard({ data, owner, onSaved }: { data: IntegrationsRes["slip2go"]; owner: boolean; onSaved: () => void }) {
  const form = useProviderForm("slip2go", onSaved);
  const f = data.fields;
  const auto = (form.edits.autoConfirm !== undefined ? form.edits.autoConfirm : f.autoConfirm.value) !== "off";

  return (
    <SettingsCard
      icon={ScanLine}
      title="ตรวจสลิปอัตโนมัติ (Slip2Go)"
      description="ลูกค้าแนบสลิป → ระบบส่งตรวจกับธนาคารผ่าน Slip2Go ตรวจยอดตรง + ไม่ใช่สลิปซ้ำ"
      action={<Badge color={data.status.ready ? "green" : "gray"}>{data.status.ready ? "พร้อมใช้งาน" : "ยังไม่ตั้งค่า"}</Badge>}
    >
      <div className={styles.stack}>
        <PlainField label="API URL" name="apiUrl" field={f.apiUrl} form={form} owner={owner} placeholder="https://…" hint="คัดลอกจาก app.slip2go.com > ร้านของคุณ > API Connect > วิธีใช้งาน (ค่า {apiUrl})" />
        <SecretField label="Secret key" hint="หน้าเดียวกัน เมนู Authentication — เก็บเข้ารหัส ไม่แสดงเต็มอีก" field={f.secretKey} name="secretKey" form={form} owner={owner} />
        <div>
          <FieldLabel label="ยืนยันการชำระเงินอัตโนมัติ" />
          <Flex align="center" gap="2">
            <Switch checked={auto} disabled={!owner} onCheckedChange={(v) => form.set("autoConfirm", v ? "on" : "off")} />
            <Text size="2">{auto ? "สลิปผ่านแล้วเปลี่ยนเป็น “ชำระแล้ว” ทันที" : "ตรวจให้อย่างเดียว แอดมินกดยืนยันเอง"}</Text>
          </Flex>
          <Hint>สลิปที่ไม่ผ่าน/ตรวจไม่ได้ จะค้างที่ “รอตรวจสลิป” พร้อมเหตุผล — ระบบไม่ปฏิเสธออเดอร์เอง</Hint>
        </div>
        <Hint>ตั้ง IP Whitelist ใน Slip2Go เป็น * (ทั้งหมด) เพราะเว็บอยู่บน Vercel ไม่มี IP คงที่</Hint>
        <Note note={form.note} />
        <ProviderActions form={form} owner={owner}>
          <Button
            variant="soft"
            onClick={() =>
              form.run(async () => {
                await api<{ ok: true }>("/admin/integrations/slip2go/test", { body: {} });
              }, "เชื่อมต่อ Slip2Go ได้ — Secret key ถูกต้อง")
            }
          >
            ทดสอบการเชื่อมต่อ
          </Button>
        </ProviderActions>
        <UpdatedBy at={data.updatedAt} by={data.updatedBy} />
      </div>
    </SettingsCard>
  );
}
