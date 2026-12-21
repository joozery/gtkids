"use client";

import { useState } from "react";
import { Badge, Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { BrandIcon } from "@/components/icons/brand-icon";
import { useAdmin } from "../../use-admin";
import { CopyBox, Hint, Note, SettingsCard } from "../settings-ui";
import { FieldLabel, ProviderActions, SecretField, UpdatedBy } from "./fields";
import type { IntegrationsRes } from "./types";
import { useProviderForm } from "./use-provider-form";
import styles from "../settings.module.css";

export function LineCard({ data, owner, onSaved }: { data: IntegrationsRes["line"]; owner: boolean; onSaved: () => void }) {
  const form = useProviderForm("line", onSaved);
  // รายชื่อคนที่เคยทัก OA — ให้เลือกผู้รับแจ้งเตือนได้โดยไม่ต้องหา userId เอง
  const { data: chats } = useAdmin<{ conversations: { id: string; name: string }[] }>(owner ? "/chats" : null, { revalidateOnFocus: false });
  const [bot, setBot] = useState<string>();
  const f = data.fields;
  const notifyValue = form.edits.notifyTo !== undefined ? form.edits.notifyTo ?? "" : f.notifyTo.value ?? "";
  const people = chats?.conversations.filter((c) => c.id.startsWith("line-")) ?? [];
  const webhookUrl = `${typeof window === "undefined" ? "" : window.location.origin}/api/webhooks/line`;

  return (
    <SettingsCard
      iconNode={<BrandIcon id="line" size={22} />}
      title="LINE Official Account"
      description="ใช้ทั้งแจ้งเตือนออเดอร์ถึงร้าน และกล่องแชทลูกค้า — ค่าจาก LINE Developers > channel ของร้าน"
      action={
        <Flex gap="1" wrap="wrap" justify="end">
          <Badge color={data.status.notify ? "green" : "gray"}>แจ้งเตือน {data.status.notify ? "พร้อม" : "–"}</Badge>
          <Badge color={data.status.chat ? "green" : "gray"}>แชท {data.status.chat ? "พร้อม" : "–"}</Badge>
        </Flex>
      }
    >
      <div className={styles.stack}>
        <SecretField label="Channel access token (long-lived)" hint="แท็บ Messaging API > ล่างสุด กด Issue" field={f.channelAccessToken} name="channelAccessToken" form={form} owner={owner} />
        <SecretField label="Channel secret" hint="แท็บ Basic settings — ใช้ยืนยันว่า webhook มาจาก LINE จริง" field={f.channelSecret} name="channelSecret" form={form} owner={owner} />

        <div>
          <FieldLabel label="ผู้รับแจ้งเตือนออเดอร์ (userId / groupId)" source={form.edits.notifyTo === undefined ? f.notifyTo.source : undefined} />
          <Flex gap="2" wrap="wrap">
            <TextField.Root style={{ flex: "1 1 220px" }} placeholder="Uxxxxxxxx… หรือ Cxxxxxxxx…" value={notifyValue} disabled={!owner} onChange={(e) => form.set("notifyTo", e.target.value)} />
            {owner && people.length > 0 && (
              <Select.Root value="" onValueChange={(v) => form.set("notifyTo", v)}>
                <Select.Trigger placeholder="เลือกจากคนที่ทักแชท…" />
                <Select.Content>
                  {people.map((c) => <Select.Item key={c.id} value={c.id.slice(5)}>{c.name}</Select.Item>)}
                </Select.Content>
              </Select.Root>
            )}
          </Flex>
          <Hint>วิธีง่ายสุด: ใช้ LINE ของคุณแอดเพื่อน OA แล้วทักมา 1 ข้อความ จากนั้นเลือกชื่อตัวเองจากรายการ</Hint>
        </div>

        <div>
          <FieldLabel label="Webhook URL" />
          <CopyBox text={webhookUrl} />
          <Hint>ใส่ใน Messaging API &gt; Webhook settings แล้วเปิด “Use webhook” · ปิดข้อความตอบกลับอัตโนมัติใน LINE OA Manager</Hint>
        </div>

        <Note note={form.note} />
        {bot && <Text size="2" color="green"><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> เชื่อมกับ OA: {bot}</Text>}

        <ProviderActions form={form} owner={owner}>
          <Button
            variant="soft"
            onClick={() =>
              form.run(async () => {
                const r = await api<{ bot: { displayName: string; basicId: string } }>("/admin/integrations/line/test", { body: {} });
                setBot(`${r.bot.displayName} (${r.bot.basicId})`);
              }, "Token ใช้งานได้")
            }
          >
            ทดสอบการเชื่อมต่อ
          </Button>
          <Button variant="soft" color="gray" disabled={!data.status.notify} onClick={() => form.run(() => api("/admin/integrations/line/test-notify", { body: {} }), "ส่งข้อความทดสอบแล้ว — เช็คใน LINE")}>
            ส่งแจ้งเตือนทดสอบ
          </Button>
        </ProviderActions>
        <UpdatedBy at={data.updatedAt} by={data.updatedBy} />
      </div>
    </SettingsCard>
  );
}
