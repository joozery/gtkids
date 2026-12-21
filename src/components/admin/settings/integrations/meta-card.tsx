"use client";

import { useState } from "react";
import { Badge, Button, Flex, Text } from "@radix-ui/themes";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { BrandIcon } from "@/components/icons/brand-icon";
import { CopyBox, Hint, Note, SettingsCard } from "../settings-ui";
import { FieldLabel, PlainField, ProviderActions, SecretField, UpdatedBy } from "./fields";
import type { IntegrationsRes } from "./types";
import { useProviderForm } from "./use-provider-form";
import styles from "../settings.module.css";

export function MetaCard({ data, owner, onSaved }: { data: IntegrationsRes["meta"]; owner: boolean; onSaved: () => void }) {
  const form = useProviderForm("meta", onSaved);
  const [page, setPage] = useState<string>();
  const [subscribed, setSubscribed] = useState<boolean>();
  const f = data.fields;
  const webhookUrl = `${typeof window === "undefined" ? "" : window.location.origin}/api/webhooks/meta`;

  return (
    <SettingsCard
      iconNode={
        <Flex gap="1" align="center">
          <BrandIcon id="facebook" size={18} />
          <BrandIcon id="instagram" size={18} />
        </Flex>
      }
      title="Facebook Page / Instagram"
      description="ค่าจาก Meta for Developers (แอปที่ผูกกับเพจร้าน)"
      action={
        <Flex gap="1" wrap="wrap" justify="end">
          <Badge color={data.status.messenger ? "green" : "gray"}>Messenger {data.status.messenger ? "พร้อม" : "–"}</Badge>
          <Badge color={data.status.instagram ? "green" : "gray"}>Instagram {data.status.instagram ? "พร้อม" : "–"}</Badge>
        </Flex>
      }
    >
      <div className={styles.stack}>
        <div className={styles.grid2}>
          <PlainField label="App ID" name="appId" field={f.appId} form={form} owner={owner} placeholder="เช่น 1234567890" />
          <PlainField label="Page ID" name="pageId" field={f.pageId} form={form} owner={owner} placeholder="เช่น 1029384756" />
        </div>
        <SecretField label="App secret" hint="App settings > Basic" field={f.appSecret} name="appSecret" form={form} owner={owner} />
        <SecretField label="Page access token" hint="แนะนำแบบไม่หมดอายุ (System User ใน Business Settings)" field={f.pageAccessToken} name="pageAccessToken" form={form} owner={owner} />
        <PlainField label="Instagram Business Account ID" name="instagramAccountId" field={f.instagramAccountId} form={form} owner={owner} placeholder="ไม่บังคับ — กดทดสอบแล้วระบบหาให้" hint="บัญชี IG ต้องเป็น Business/Creator และผูกกับเพจนี้" />
        <div className={styles.grid2}>
          <div>
            <FieldLabel label="Callback URL" />
            <CopyBox text={webhookUrl} />
          </div>
          <div>
            <FieldLabel label="Verify token" />
            {f.verifyToken.value ? <CopyBox text={f.verifyToken.value} /> : <Hint>กดบันทึกครั้งแรก ระบบจะสร้างให้อัตโนมัติ</Hint>}
          </div>
        </div>
        <SetupSteps />

        <Note note={form.note} />
        {page && <Text size="2" color="green"><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> {page}</Text>}
        {subscribed === false && (
          <Text size="2" color="amber">เพจยังไม่ได้เปิดรับข้อความเข้าแอป — กด “เปิดรับข้อความจากเพจ”</Text>
        )}

        <ProviderActions form={form} owner={owner}>
          <Button
            variant="soft"
            onClick={() =>
              form.run(async () => {
                const r = await api<{ page: { name: string }; instagram: { id: string; username?: string } | null; subscribed: boolean }>("/admin/integrations/meta/test", { body: {} });
                setSubscribed(r.subscribed);
                setPage(`เพจ: ${r.page.name}${r.instagram ? ` · IG: @${r.instagram.username ?? r.instagram.id}` : " · ยังไม่พบ IG ที่ผูกกับเพจ"}`);
                if (owner && r.instagram && !f.instagramAccountId.value) {
                  await api("/admin/integrations/meta", { method: "PUT", body: { instagramAccountId: r.instagram.id } });
                  onSaved();
                }
              }, "เชื่อมต่อ Facebook ได้")
            }
          >
            ทดสอบการเชื่อมต่อ
          </Button>
          {owner && (
            <Button
              variant="soft"
              color="gray"
              disabled={!data.status.messenger}
              onClick={() =>
                form.run(async () => {
                  await api("/admin/integrations/meta/subscribe", { body: {} });
                  setSubscribed(true);
                }, "เพจเปิดรับข้อความเข้าแอปแล้ว")
              }
            >
              เปิดรับข้อความจากเพจ
            </Button>
          )}
        </ProviderActions>
        <UpdatedBy at={data.updatedAt} by={data.updatedBy} />
      </div>
    </SettingsCard>
  );
}

function SetupSteps() {
  return (
    <details className={styles.steps}>
      <summary>ขั้นตอนตั้งค่าใน Meta for Developers</summary>
      <ol>
        <li>สร้างแอปประเภท Business แล้วเพิ่ม product <b>Messenger</b> และ <b>Instagram</b></li>
        <li>ผูกเพจร้าน (และบัญชี IG Business ที่เชื่อมกับเพจ) แล้วสร้าง Page access token — ใส่พร้อม App ID / App secret / Page ID ด้านบน แล้วกดบันทึก</li>
        <li>ที่ Webhooks ของ Messenger และ Instagram ใส่ Callback URL + Verify token ด้านบน แล้ว subscribe field <code>messages</code>, <code>messaging_postbacks</code>, <code>message_echoes</code></li>
        <li>กด “เปิดรับข้อความจากเพจ” ด้านล่าง แล้วกด “ทดสอบการเชื่อมต่อ”</li>
        <li>ใช้งานจริงกับลูกค้าทั่วไป: ส่งแอปขอ App Review สิทธิ์ <code>pages_messaging</code> และ <code>instagram_manage_messages</code> (ระหว่างรอ ทดสอบได้กับบัญชีที่เป็นแอดมิน/ผู้ทดสอบของแอป)</li>
      </ol>
    </details>
  );
}
