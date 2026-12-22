"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Callout, DropdownMenu, IconButton, SegmentedControl, Skeleton, TextField } from "@radix-ui/themes";
import { AlertCircle, Check, Crown, KeyRound, MoreHorizontal, Pencil, Search, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import { useAdmin, type AdminUser } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { initial, whenText } from "../chats/chat-types";
import { DeleteUserDialog, PasswordDialog, UserFormDialog } from "./user-dialogs";
import type { UserRow } from "./user-types";
import styles from "./users.module.css";

type Filter = "all" | AdminUser["role"];
type Modal = { kind: "create" } | { kind: "edit" | "password" | "delete"; user: UserRow } | null;

export function UsersView() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, mutate, error } = useAdmin<{ users: UserRow[] }>("/users");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState<string>();

  const users = data?.users;
  const owners = users?.filter((u) => u.role === "owner").length ?? 0;
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (users ?? []).filter(
      (u) => (filter === "all" || u.role === filter) && (!term || u.name.toLowerCase().includes(term) || u.username.includes(term)),
    );
  }, [users, q, filter]);

  const done = (msg: string) => {
    setModal(null);
    setNotice(msg);
    mutate();
  };

  return (
    <>
      <AdminPageHeader
        title="ผู้ใช้งานหลังบ้าน"
        subtitle="เพิ่มพนักงาน กำหนดสิทธิ์ และจัดการรหัสผ่าน"
        actions={
          <Button onClick={() => setModal({ kind: "create" })}>
            <UserPlus size={16} /> เพิ่มผู้ใช้
          </Button>
        }
      />

      {error && (
        <Callout.Root color="red" mb="4">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error.message}</Callout.Text>
        </Callout.Root>
      )}

      {notice && (
        <div className={styles.notice} role="status">
          <Check size={16} aria-hidden />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(undefined)} aria-label="ปิด"><X size={14} /></button>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={styles.stats} aria-label="สรุป">
            <Stat icon={Users} label="ผู้ใช้ทั้งหมด" value={users?.length} />
            <Stat icon={Crown} label="เจ้าของร้าน" value={users && owners} tone="amber" />
            <Stat icon={ShieldCheck} label="พนักงาน" value={users && users.length - owners} tone="indigo" />
          </section>

          <div className={styles.toolbar}>
            <TextField.Root
              className={styles.search}
              placeholder="ค้นหาชื่อหรือชื่อผู้ใช้"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="ค้นหาผู้ใช้"
            >
              <TextField.Slot><Search size={16} /></TextField.Slot>
              {q && (
                <TextField.Slot>
                  <IconButton size="1" variant="ghost" color="gray" onClick={() => setQ("")} aria-label="ล้างคำค้นหา"><X size={14} /></IconButton>
                </TextField.Slot>
              )}
            </TextField.Root>
            <SegmentedControl.Root value={filter} onValueChange={(v) => setFilter(v as Filter)} aria-label="กรองตามสิทธิ์">
              <SegmentedControl.Item value="all">ทั้งหมด</SegmentedControl.Item>
              <SegmentedControl.Item value="owner">เจ้าของ</SegmentedControl.Item>
              <SegmentedControl.Item value="staff">พนักงาน</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>

          <section className={styles.card} aria-label="รายชื่อผู้ใช้">
            {!users && !error && (
              <div className={styles.skeletons}>
                {[0, 1, 2].map((i) => <Skeleton key={i} height="56px" />)}
              </div>
            )}
            {users && shown.length === 0 && (
              <div className={styles.empty}>
                <Users size={28} aria-hidden />
                <p>{q || filter !== "all" ? "ไม่พบผู้ใช้ที่ตรงกับเงื่อนไข" : "ยังไม่มีผู้ใช้"}</p>
              </div>
            )}
            <ul className={styles.list}>
              {shown.map((u) => {
                const self = u.id === me?.user.id;
                return (
                  <li key={u.id} className={styles.row}>
                    <span className={styles.avatar} data-role={u.role} aria-hidden>{initial(u.name)}</span>
                    <div className={styles.who}>
                      <span className={styles.name}>
                        {u.name}
                        {self && <span className={styles.you}>คุณ</span>}
                      </span>
                      <span className={styles.username}>@{u.username}</span>
                    </div>
                    <div className={styles.role}>
                      <Badge color={u.role === "owner" ? "amber" : "indigo"} variant="soft" radius="full">
                        {u.role === "owner" ? <Crown size={12} /> : <ShieldCheck size={12} />}
                        {u.role === "owner" ? "เจ้าของ" : "พนักงาน"}
                      </Badge>
                    </div>
                    <div className={styles.activity}>
                      <span className={styles.dot} data-on={u.activeSessions > 0 || undefined} aria-hidden />
                      <span>
                        {u.lastLoginAt ? `เข้าใช้ล่าสุด ${whenText(u.lastLoginAt)}` : "ยังไม่ได้เข้าใช้"}
                        <small>เพิ่มเมื่อ {new Date(u.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}</small>
                      </span>
                    </div>
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger>
                        <IconButton variant="ghost" color="gray" aria-label={`จัดการ ${u.name}`}>
                          <MoreHorizontal size={18} />
                        </IconButton>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Content align="end">
                        <DropdownMenu.Item onSelect={() => setModal({ kind: "edit", user: u })}>
                          <Pencil size={14} /> แก้ไขข้อมูล
                        </DropdownMenu.Item>
                        <DropdownMenu.Item onSelect={() => setModal({ kind: "password", user: u })}>
                          <KeyRound size={14} /> ตั้งรหัสผ่านใหม่
                        </DropdownMenu.Item>
                        {!self && (
                          <>
                            <DropdownMenu.Separator />
                            <DropdownMenu.Item color="red" onSelect={() => setModal({ kind: "delete", user: u })}>
                              <Trash2 size={14} /> ลบผู้ใช้
                            </DropdownMenu.Item>
                          </>
                        )}
                      </DropdownMenu.Content>
                    </DropdownMenu.Root>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className={styles.side} aria-label="สิทธิ์การใช้งาน">
          <h2 className={styles.sideTitle}>สิทธิ์การใช้งาน</h2>
          <RoleInfo
            role="owner"
            items={["ทุกอย่างที่พนักงานทำได้", "ตั้งค่าร้าน การชำระเงิน และการเชื่อมต่อ", "เพิ่ม แก้ไข และลบผู้ใช้"]}
          />
          <RoleInfo
            role="staff"
            items={["จัดการออเดอร์ ตรวจสลิป และจัดส่ง", "เพิ่มและแก้ไขสินค้า ปรับสต็อก", "ตอบแชทลูกค้า"]}
          />
        </aside>
      </div>

      {modal?.kind === "create" && <UserFormDialog onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === "edit" && (
        <UserFormDialog
          user={modal.user}
          lockRole={modal.user.id === me?.user.id ? "เปลี่ยนสิทธิ์ของตัวเองไม่ได้" : modal.user.role === "owner" && owners <= 1 ? "ร้านต้องมีเจ้าของอย่างน้อย 1 คน" : undefined}
          onClose={() => setModal(null)}
          onDone={done}
        />
      )}
      {modal?.kind === "password" && (
        <PasswordDialog user={modal.user} self={modal.user.id === me?.user.id} onClose={() => setModal(null)} onDone={done} />
      )}
      {modal?.kind === "delete" && <DeleteUserDialog user={modal.user} onClose={() => setModal(null)} onDone={done} />}
    </>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value?: number; tone?: "amber" | "indigo" }) {
  return (
    <div className={styles.stat} data-tone={tone}>
      <span className={styles.statIcon}><Icon size={18} aria-hidden /></span>
      <span className={styles.statBody}>
        <span className={styles.statLabel}>{label}</span>
        <Skeleton loading={value === undefined}>
          <span className={styles.statValue}>{value ?? 0}</span>
        </Skeleton>
      </span>
    </div>
  );
}

function RoleInfo({ role, items }: { role: AdminUser["role"]; items: string[] }) {
  const Icon = role === "owner" ? Crown : ShieldCheck;
  return (
    <div className={styles.roleInfo} data-role={role}>
      <div className={styles.roleHead}>
        <span className={styles.roleIcon}><Icon size={16} aria-hidden /></span>
        {role === "owner" ? "เจ้าของร้าน" : "พนักงาน"}
      </div>
      <ul>
        {items.map((t) => (
          <li key={t}><Check size={14} aria-hidden />{t}</li>
        ))}
      </ul>
    </div>
  );
}
