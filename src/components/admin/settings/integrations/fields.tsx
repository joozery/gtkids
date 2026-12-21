"use client";

import { useState } from "react";
import { Badge, Button, Code, Flex, IconButton, Text, TextField, Tooltip } from "@radix-ui/themes";
import { Eye, EyeOff, KeyRound, Pencil, X } from "lucide-react";
import type { AdminField } from "./types";
import type { ProviderForm } from "./use-provider-form";
import { Hint } from "../settings-ui";

export function FieldLabel({ label, source }: { label: string; source?: "db" | "env" }) {
  return (
    <Flex align="center" gap="2" mb="1">
      <Text size="2" weight="medium">{label}</Text>
      {source === "env" && (
        <Tooltip content="ยังใช้ค่าจากไฟล์ .env — บันทึกค่าใหม่ที่นี่เพื่อแทนที่">
          <Badge size="1" color="gray" variant="soft">จาก .env</Badge>
        </Tooltip>
      )}
    </Flex>
  );
}

/** ช่องค่าทั่วไป (ไม่ลับ) */
export function PlainField({ label, name, field, form, owner, placeholder, hint }: { label: string; name: string; field: AdminField; form: ProviderForm; owner: boolean; placeholder?: string; hint?: string }) {
  const edit = form.edits[name];
  return (
    <div>
      <FieldLabel label={label} source={edit === undefined ? field.source : undefined} />
      <TextField.Root placeholder={placeholder} value={edit !== undefined ? edit ?? "" : field.value ?? ""} disabled={!owner} onChange={(e) => form.set(name, e.target.value)} />
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

/** ช่องค่าลับ — แสดงแค่ 4 ตัวท้าย กด “เปลี่ยน” เพื่อวางค่าใหม่ */
export function SecretField({ label, hint, name, field, form, owner }: { label: string; hint?: string; name: string; field: AdminField; form: ProviderForm; owner: boolean }) {
  const [show, setShow] = useState(false);
  const edit = form.edits[name];
  const editing = typeof edit === "string";

  return (
    <div>
      <FieldLabel label={label} source={edit === undefined ? field.source : undefined} />
      {editing ? (
        <TextField.Root autoFocus type={show ? "text" : "password"} autoComplete="off" placeholder="วางค่าใหม่ที่นี่" value={edit} onChange={(e) => form.set(name, e.target.value)}>
          <TextField.Slot><KeyRound size={14} /></TextField.Slot>
          <TextField.Slot>
            <IconButton size="1" variant="ghost" color="gray" type="button" aria-label={show ? "ซ่อน" : "แสดง"} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={14} /> : <Eye size={14} />}
            </IconButton>
            <IconButton size="1" variant="ghost" color="gray" type="button" aria-label="ยกเลิก" onClick={() => form.set(name, undefined)}>
              <X size={14} />
            </IconButton>
          </TextField.Slot>
        </TextField.Root>
      ) : (
        <Flex align="center" gap="2" wrap="wrap" style={{ minHeight: 32 }}>
          {edit === null ? (
            <Text size="2" color="red">จะลบเมื่อกดบันทึก</Text>
          ) : field.set ? (
            <Code size="2" variant="ghost">••••••••{field.preview}</Code>
          ) : (
            <Text size="2" color="gray">ยังไม่ได้ตั้ง</Text>
          )}
          {field.broken && <Badge color="amber">ถอดรหัสค่าเดิมไม่ได้ (SESSION_SECRET เปลี่ยน) — ใส่ใหม่</Badge>}
          {owner && (
            <Flex gap="1" ml="auto">
              {edit === null ? (
                <Button size="1" variant="ghost" color="gray" onClick={() => form.set(name, undefined)}>ยกเลิก</Button>
              ) : (
                <>
                  <Button size="1" variant="soft" onClick={() => form.set(name, "")}><Pencil size={12} /> {field.set ? "เปลี่ยน" : "ใส่ค่า"}</Button>
                  {field.source === "db" && <Button size="1" variant="ghost" color="red" onClick={() => form.set(name, null)}>ลบ</Button>}
                </>
              )}
            </Flex>
          )}
        </Flex>
      )}
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

const dtFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

export function UpdatedBy({ at, by }: { at?: string; by?: string }) {
  if (!at) return null;
  return <Text size="1" color="gray">แก้ไขล่าสุด {dtFmt.format(new Date(at))}{by ? ` โดย ${by}` : ""}</Text>;
}

/** ปุ่มบันทึก/ยกเลิก ของการ์ดผู้ให้บริการ */
export function ProviderActions({ form, owner, children }: { form: ProviderForm; owner: boolean; children?: React.ReactNode }) {
  return (
    <Flex gap="2" wrap="wrap" align="center">
      {owner && form.dirty && (
        <>
          <Button loading={form.saving} onClick={form.save}>บันทึก</Button>
          <Button variant="ghost" color="gray" onClick={form.reset} disabled={form.saving}>ยกเลิก</Button>
        </>
      )}
      {!form.dirty && children}
    </Flex>
  );
}
