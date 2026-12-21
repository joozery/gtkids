"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAdmin, type AdminUser } from "../use-admin";
import { SECTION_KEYS, type AdminSettings, type SectionValue, type SettingsSection } from "./types";

type Res = { settings: AdminSettings };

function pick<S extends SettingsSection>(s: AdminSettings, section: S): SectionValue<S> {
  return Object.fromEntries(SECTION_KEYS[section].map((k) => [k, s[k]])) as SectionValue<S>;
}

/**
 * ข้อมูล 1 หมวดของหน้าตั้งค่า — ทุกหน้าใช้ cache /settings ก้อนเดียวกัน (สลับแท็บไม่ต้องโหลดใหม่)
 * แก้ไขเก็บเป็น draft ในหน้า จนกดบันทึก → PATCH เฉพาะหมวดนั้น
 */
export function useSettingsSection<S extends SettingsSection>(section: S) {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, error, mutate, isValidating } = useAdmin<Res>("/settings", { revalidateOnFocus: false });
  const [draft, setDraft] = useState<SectionValue<S> | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();

  const server = data ? pick(data.settings, section) : undefined;
  const value = draft ?? server;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(server);
  const owner = me?.user.role === "owner";

  // เตือนก่อนปิดแท็บ/รีเฟรช ถ้ายังไม่บันทึก
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(patch: Partial<SectionValue<S>>) {
    if (!value) return;
    setResult(undefined);
    setDraft({ ...value, ...patch });
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setResult(undefined);
    try {
      const res = await api<Res>(`/admin/settings/${section}`, { method: "PATCH", body: draft });
      await mutate(res, { revalidate: false });
      setDraft(null);
      setResult({ ok: true, text: "บันทึกแล้ว" });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return {
    value,
    settings: data?.settings,
    error,
    retry: () => mutate(),
    retrying: isValidating,
    owner,
    dirty,
    saving,
    result,
    update,
    save,
    reset: () => {
      setDraft(null);
      setResult(undefined);
    },
  };
}

export type SectionForm<S extends SettingsSection> = ReturnType<typeof useSettingsSection<S>>;
