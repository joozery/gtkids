"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { ProviderId } from "./types";

type Edits = Record<string, string | null | undefined>;
export type Note = { ok: boolean; text: string };

const SECRET_FIELDS: Record<ProviderId, string[]> = { line: ["channelAccessToken", "channelSecret"], meta: ["appSecret", "pageAccessToken"], slip2go: ["secretKey"] };

/**
 * ฟอร์มของผู้ให้บริการ 1 ราย — เก็บเฉพาะช่องที่แก้ แล้ว PUT ไปทีเดียว
 * ค่าลับ: undefined = คงเดิม, "" = กำลังพิมพ์ใหม่ (ยังไม่ส่ง), null = ลบ
 */
export function useProviderForm(provider: ProviderId, onSaved: () => void) {
  const [edits, setEdits] = useState<Edits>({});
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<Note>();

  const body = Object.fromEntries(
    Object.entries(edits).filter(([k, v]) => v !== undefined && !(v === "" && SECRET_FIELDS[provider].includes(k))),
  );
  const dirty = Object.keys(body).length > 0;

  async function run(fn: () => Promise<unknown>, okText: string) {
    setNote(undefined);
    try {
      await fn();
      setNote({ ok: true, text: okText });
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    }
  }

  return {
    edits,
    dirty,
    saving,
    note,
    run,
    set: (name: string, v: string | null | undefined) => setEdits((e) => ({ ...e, [name]: v })),
    reset: () => setEdits({}),
    save: async () => {
      setSaving(true);
      await run(async () => {
        await api(`/admin/integrations/${provider}`, { method: "PUT", body });
        setEdits({});
        onSaved();
      }, "บันทึกแล้ว — มีผลทันที");
      setSaving(false);
    },
  };
}

export type ProviderForm = ReturnType<typeof useProviderForm>;
