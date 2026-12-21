"use client";

import { useState } from "react";
import { Badge, Button, Callout, Code, Flex, Text } from "@radix-ui/themes";
import { KeyRound, TerminalSquare } from "lucide-react";
import { api } from "@/lib/api";
import { useAdmin, type AdminUser } from "../../use-admin";
import type { AdminSettings } from "../types";
import { CopyBox, LoadError, Loading, Note, ReadOnlyNote, SectionHead, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

type Res = { settings: AdminSettings };
const dtFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

export function ApiSettings() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, error, mutate, isValidating } = useAdmin<Res>("/settings", { revalidateOnFocus: false });
  const [newKey, setNewKey] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string }>();
  const owner = me?.user.role === "owner";
  const key = data?.settings.apiKey;
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  async function run(fn: () => Promise<Res>, okText: string) {
    setBusy(true);
    setNote(undefined);
    try {
      await mutate(await fn(), { revalidate: false });
      setNote({ ok: true, text: okText });
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionHead title="API สต็อก" description="ให้ระบบอื่น (ตัวกลาง Shopee/Lazada, Google Sheets ฯลฯ) อ่านและตัดสต็อกจากร้านนี้" />
      {!data ? (
        error ? <LoadError message={error.message} retry={() => mutate()} retrying={isValidating} /> : <Loading />
      ) : (
        <div className={styles.stack}>
          {!owner && <ReadOnlyNote />}
          <SettingsCard
            icon={KeyRound}
            title="API key"
            description={key ? `สร้างเมื่อ ${dtFmt.format(new Date(key.createdAt))}` : "ยังไม่ได้เปิดใช้ API"}
            action={key ? <Badge color="green">เปิดใช้งาน</Badge> : <Badge color="gray">ปิด</Badge>}
          >
            <Flex direction="column" gap="3">
              {newKey && (
                <Callout.Root color="amber">
                  <Callout.Text>
                    <strong>คัดลอกเก็บไว้ตอนนี้</strong> — คีย์จะแสดงครั้งเดียวเท่านั้น
                  </Callout.Text>
                </Callout.Root>
              )}
              {newKey ? <CopyBox text={newKey} /> : key && <Code size="3" variant="ghost">{key.preview}••••••••••••</Code>}
              <Note note={note} />
              {owner && (
                <Flex gap="2" wrap="wrap">
                  <Button
                    loading={busy}
                    onClick={() =>
                      run(async () => {
                        const r = await api<Res & { key: string }>("/admin/settings/api-key", { body: {} });
                        setNewKey(r.key);
                        return r;
                      }, key ? "สร้างคีย์ใหม่แล้ว — คีย์เก่าใช้ไม่ได้อีก" : "สร้างคีย์แล้ว")
                    }
                  >
                    {key ? "สร้างคีย์ใหม่" : "สร้างคีย์"}
                  </Button>
                  {key && (
                    <Button
                      variant="soft"
                      color="red"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          setNewKey(undefined);
                          return api<Res>("/admin/settings/api-key", { method: "DELETE" });
                        }, "ปิดการใช้ API แล้ว")
                      }
                    >
                      ปิดใช้งาน
                    </Button>
                  )}
                </Flex>
              )}
            </Flex>
          </SettingsCard>

          <SettingsCard icon={TerminalSquare} title="วิธีเรียกใช้" description={<>ส่งคีย์ใน header <Code size="1">x-api-key</Code></>}>
            <Flex direction="column" gap="2">
              <Text size="2" weight="medium">ดูสต็อกทั้งหมด</Text>
              <CopyBox text={`curl -H "x-api-key: YOUR_KEY" ${origin}/api/v1/stock`} />
            </Flex>
          </SettingsCard>
        </div>
      )}
    </>
  );
}
