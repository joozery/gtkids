"use client";

import { useState } from "react";
import { AlertDialog, Button, Callout, Dialog, Flex, IconButton, RadioCards, Text, TextField, Tooltip } from "@radix-ui/themes";
import { AlertCircle, AtSign, Check, CircleCheck, Copy, Crown, Eye, EyeOff, Lock, ShieldCheck, Sparkles, User } from "lucide-react";
import { api } from "@/lib/api";
import type { AdminUser } from "../use-admin";
import type { UserRow } from "./user-types";
import styles from "./users.module.css";

type Done = (message: string) => void;

/** เพิ่มผู้ใช้ (ไม่มี user) หรือแก้ชื่อ/สิทธิ์ (มี user) */
export function UserFormDialog({ user, lockRole, onClose, onDone }: { user?: UserRow; lockRole?: string; onClose: () => void; onDone: Done }) {
  const editing = !!user;
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminUser["role"]>(user?.role ?? "staff");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ username: string; password: string; name: string }>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      if (user) {
        await api(`/admin/users/${user.id}`, { method: "PATCH", body: lockRole ? { name } : { name, role } });
        onDone(`บันทึกข้อมูลของ ${name.trim()} แล้ว`);
      } else {
        const res = await api<{ user: AdminUser }>("/admin/users", { body: { name, username, password, role } });
        setCreated({ username: res.user.username, password, name: res.user.name });
        setBusy(false);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (created) {
    const finish = () => onDone(`เพิ่ม ${created.name} (@${created.username}) แล้ว`);
    return (
      <Dialog.Root open onOpenChange={(o) => !o && finish()}>
        <Dialog.Content maxWidth="440px">
          <Credentials title={`เพิ่ม ${created.name} แล้ว`} username={created.username} password={created.password} onClose={finish} />
        </Dialog.Content>
      </Dialog.Root>
    );
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="520px">
        <Dialog.Title>{editing ? "แก้ไขผู้ใช้" : "เพิ่มผู้ใช้ใหม่"}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">
          {editing ? `@${user.username}` : "สร้างบัญชีให้พนักงานหรือเจ้าของร่วมเข้าใช้หลังบ้าน"}
        </Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <Field label="ชื่อที่แสดง">
              <TextField.Root required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น น้องมิ้น" autoFocus>
                <TextField.Slot><User size={16} /></TextField.Slot>
              </TextField.Root>
            </Field>

            {!editing && (
              <>
                <Field label="ชื่อผู้ใช้" hint="ใช้ตอนเข้าสู่ระบบ · a-z 0-9 . _ - @ อย่างน้อย 3 ตัว">
                  <TextField.Root
                    required
                    minLength={3}
                    maxLength={40}
                    pattern="[a-zA-Z0-9._@\-]+"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="เช่น mint"
                  >
                    <TextField.Slot><AtSign size={16} /></TextField.Slot>
                  </TextField.Root>
                </Field>
                <PasswordField value={password} onChange={setPassword} label="รหัสผ่าน" />
              </>
            )}

            <Field label="สิทธิ์" hint={lockRole}>
              <RadioCards.Root
                value={role}
                onValueChange={(v) => setRole(v as AdminUser["role"])}
                columns="2"
                gap="2"
                size="1"
                disabled={!!lockRole}
              >
                <RadioCards.Item value="staff" className={styles.roleCard}>
                  <ShieldCheck size={18} className={styles.roleCardIcon} data-role="staff" />
                  <span><b>พนักงาน</b><small>ออเดอร์ สินค้า สต็อก แชท</small></span>
                </RadioCards.Item>
                <RadioCards.Item value="owner" className={styles.roleCard}>
                  <Crown size={18} className={styles.roleCardIcon} data-role="owner" />
                  <span><b>เจ้าของ</b><small>ทุกอย่าง + ตั้งค่า + ผู้ใช้</small></span>
                </RadioCards.Item>
              </RadioCards.Root>
            </Field>

            {error && <ErrorBox text={error} />}
          </Flex>
          <Flex justify="end" gap="2" mt="5">
            <Dialog.Close><Button type="button" variant="soft" color="gray" disabled={busy}>ยกเลิก</Button></Dialog.Close>
            <Button type="submit" loading={busy}>{editing ? "บันทึก" : "เพิ่มผู้ใช้"}</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export function PasswordDialog({ user, self, onClose, onDone }: { user: UserRow; self: boolean; onClose: () => void; onDone: Done }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/users/${user.id}/password`, { body: { password } });
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    const finish = () => onDone(self ? "เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นที่เข้าสู่ระบบไว้ต้องเข้าใหม่" : `ตั้งรหัสผ่านใหม่ให้ ${user.name} แล้ว`);
    return (
      <Dialog.Root open onOpenChange={(o) => !o && finish()}>
        <Dialog.Content maxWidth="440px">
          <Credentials title="ตั้งรหัสผ่านใหม่แล้ว" username={user.username} password={password} onClose={finish} />
        </Dialog.Content>
      </Dialog.Root>
    );
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="440px">
        <Dialog.Title>ตั้งรหัสผ่านใหม่</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">
          {user.name} (@{user.username})
        </Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <PasswordField value={password} onChange={setPassword} label="รหัสผ่านใหม่" autoFocus />
            <Callout.Root color="amber" size="1">
              <Callout.Icon><AlertCircle size={14} /></Callout.Icon>
              <Callout.Text>
                {self ? "เครื่องอื่นที่เข้าสู่ระบบด้วยบัญชีนี้จะถูกออกจากระบบ" : "ผู้ใช้นี้จะถูกออกจากระบบทุกเครื่อง และต้องเข้าใหม่ด้วยรหัสผ่านนี้"}
              </Callout.Text>
            </Callout.Root>
            {error && <ErrorBox text={error} />}
          </Flex>
          <Flex justify="end" gap="2" mt="5">
            <Dialog.Close><Button type="button" variant="soft" color="gray" disabled={busy}>ยกเลิก</Button></Dialog.Close>
            <Button type="submit" loading={busy}>บันทึกรหัสผ่าน</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export function DeleteUserDialog({ user, onClose, onDone }: { user: UserRow; onClose: () => void; onDone: Done }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/users/${user.id}`, { method: "DELETE" });
      onDone(`ลบ ${user.name} แล้ว`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>ลบผู้ใช้ {user.name}?</AlertDialog.Title>
        <AlertDialog.Description size="2">
          @{user.username} จะเข้าหลังบ้านไม่ได้อีก และถูกออกจากระบบทันที ย้อนกลับไม่ได้ ถ้าต้องการให้กลับมาใช้ต้องสร้างบัญชีใหม่
        </AlertDialog.Description>
        {error && <div className={styles.dialogError}><ErrorBox text={error} /></div>}
        <Flex justify="end" gap="2" mt="4">
          <AlertDialog.Cancel><Button variant="soft" color="gray" disabled={busy}>ยกเลิก</Button></AlertDialog.Cancel>
          <Button color="red" loading={busy} onClick={remove}>ลบผู้ใช้</Button>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** แสดงชื่อผู้ใช้ + รหัสผ่านครั้งเดียวหลังบันทึก ให้คัดลอกส่งต่อ (ปิดแล้วดูอีกไม่ได้) */
function Credentials({ title, username, password, onClose }: { title: string; username: string; password: string; onClose: () => void }) {
  const [copied, setCopied] = useState<string>();

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied(undefined);
    }
  }

  return (
    <>
      <div className={styles.doneHead}>
        <CircleCheck size={28} aria-hidden />
        <Dialog.Title mb="0">{title}</Dialog.Title>
      </div>
      <Dialog.Description size="2" color="gray" mb="4">
        คัดลอกข้อมูลนี้ส่งให้เจ้าตัว รหัสผ่านจะแสดงแค่ครั้งนี้ ปิดแล้วดูอีกไม่ได้
      </Dialog.Description>
      <dl className={styles.creds}>
        <CredRow label="ชื่อผู้ใช้" value={username} copied={copied === "u"} onCopy={() => copy("u", username)} />
        <CredRow label="รหัสผ่าน" value={password} copied={copied === "p"} onCopy={() => copy("p", password)} />
      </dl>
      <Flex justify="between" gap="2" mt="5" wrap="wrap">
        <Button
          variant="soft"
          onClick={() => copy("all", `เข้าสู่ระบบหลังบ้าน: ${window.location.origin}/admin/login\nชื่อผู้ใช้: ${username}\nรหัสผ่าน: ${password}`)}
        >
          {copied === "all" ? <Check size={14} /> : <Copy size={14} />}
          {copied === "all" ? "คัดลอกแล้ว" : "คัดลอกทั้งหมด"}
        </Button>
        <Button onClick={onClose}>เสร็จ</Button>
      </Flex>
    </>
  );
}

function CredRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className={styles.credRow}>
      <dt>{label}</dt>
      <dd>
        <code>{value}</code>
        <Tooltip content={copied ? "คัดลอกแล้ว" : "คัดลอก"}>
          <IconButton size="1" variant="ghost" color={copied ? "green" : "gray"} onClick={onCopy} aria-label={`คัดลอก${label}`}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </IconButton>
        </Tooltip>
      </dd>
    </div>
  );
}

/* ── ช่องกรอก ─────────────────────────── */

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className={styles.field}>
      <Text as="div" size="2" weight="medium">{label}</Text>
      {children}
      {hint && <Text as="div" size="1" color="gray">{hint}</Text>}
    </label>
  );
}

function PasswordField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const [show, setShow] = useState(false);

  function generate() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    onChange(Array.from(bytes, (b) => chars[b % chars.length]).join(""));
    setShow(true);
  }

  return (
    <Field label={label} hint="อย่างน้อย 8 ตัวอักษร">
      <Flex gap="2">
        <TextField.Root
          className={styles.grow}
          required
          minLength={8}
          maxLength={128}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
        >
          <TextField.Slot><Lock size={16} /></TextField.Slot>
          <TextField.Slot>
            <IconButton type="button" size="1" variant="ghost" color="gray" onClick={() => setShow((s) => !s)} aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>
              {show ? <EyeOff size={14} /> : <Eye size={14} />}
            </IconButton>
          </TextField.Slot>
        </TextField.Root>
        <Tooltip content="สุ่มรหัสผ่าน 12 ตัว">
          <Button type="button" variant="soft" color="gray" onClick={generate}>
            <Sparkles size={14} /> สุ่ม
          </Button>
        </Tooltip>
      </Flex>
    </Field>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <Callout.Root color="red" size="1">
      <Callout.Icon><AlertCircle size={14} /></Callout.Icon>
      <Callout.Text>{text}</Callout.Text>
    </Callout.Root>
  );
}
