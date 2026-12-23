"use client";

import { useState } from "react";
import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Dialog,
  DropdownMenu,
  Flex,
  IconButton,
  SegmentedControl,
  Skeleton,
  Switch,
  Text,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, BookOpen, Check, ChevronDown, Copy, Link2, MoreHorizontal, Pencil, Trash2, UserPlus, Wallet } from "lucide-react";
import { BankLogo } from "@/components/common/bank-logo";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { commissionColor, commissionLabel, rateText, type AffiliateRate, type CommissionState } from "@/lib/affiliate";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import { useAdmin, type AdminUser } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { useSettingsSection } from "../settings/use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings/settings-ui";
import styles from "./affiliates.module.css";

type Stats = Record<CommissionState, { orders: number; amount: number }> & { sales: number };
type Row = {
  id: string;
  name: string;
  code: string;
  username?: string;
  status: "invited" | "active" | "suspended";
  rate: AffiliateRate | null;
  effectiveRate: AffiliateRate;
  stats: Stats;
};
type Detail = {
  affiliate: Row;
  note: string;
  orders: { orderNo: string; createdAt: string; status: OrderStatus; method: string; subtotal: number; commission: number; state: CommissionState }[];
  payouts: { id: string; amount: number; orders: number; note: string; by: string; at: string }[];
};

const STATUS = {
  invited: { label: "รอรับคำเชิญ", color: "amber" },
  active: { label: "ใช้งานอยู่", color: "green" },
  suspended: { label: "ระงับ", color: "gray" },
} as const;

const inviteUrl = (token: string) => `${window.location.origin}/affiliate/join/${token}`;
const dt = (s: string) => new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });

type Application = {
  customerId: string; status: "pending" | "approved" | "rejected"; name: string; phone: string; channel: string; note: string;
  submittedAt: string; decidedAt: string | null; decisionNote: string; accountName: string; email: string | null; providers: string[];
};

type Modal =
  | { kind: "invite" }
  | { kind: "approve" | "reject"; app: Application }
  | { kind: "edit" | "detail" | "delete"; row: Row }
  | { kind: "link"; name: string; url: string }
  | null;

export function AffiliatesView() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, error, mutate } = useAdmin<{ affiliates: Row[] }>("/affiliates");
  const apps = useAdmin<{ applications: Application[] }>("/affiliates/applications");
  const pendingApps = apps.data?.applications.filter((a) => a.status === "pending") ?? [];
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState<string>();
  const owner = me?.user.role === "owner";

  const done = (msg?: string) => {
    setModal(null);
    if (msg) setNotice(msg);
    mutate();
    apps.mutate();
  };

  async function reinvite(row: Row) {
    try {
      const res = await api<{ inviteToken: string }>(`/admin/affiliates/${row.id}/invite`, { body: {} });
      setModal({ kind: "link", name: row.name, url: inviteUrl(res.inviteToken) });
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  async function setStatus(row: Row, status: "active" | "suspended") {
    try {
      await api(`/admin/affiliates/${row.id}`, { method: "PATCH", body: { status } });
      done(status === "suspended" ? `ระงับ ${row.name} แล้ว (ลิงก์เดิมจะไม่คิดคอม)` : `เปิดใช้งาน ${row.name} แล้ว`);
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  const pendingPay = data?.affiliates.reduce((n, a) => n + a.stats.approved.amount, 0) ?? 0;

  return (
    <>
      <AdminPageHeader
        title="นายหน้า"
        subtitle="เชิญนายหน้า ตั้งอัตราคอมมิชชัน และจ่ายค่าคอมจากออเดอร์ที่ลูกค้าสั่งผ่านลิงก์ของเขา"
        actions={owner ? <Button onClick={() => setModal({ kind: "invite" })}><UserPlus size={16} /> เชิญนายหน้า</Button> : undefined}
      />

      <Guide />

      {notice && (
        <Callout.Root color="green" mb="3" size="1">
          <Callout.Icon><Check size={16} /></Callout.Icon>
          <Callout.Text>{notice}</Callout.Text>
        </Callout.Root>
      )}
      {error && (
        <Callout.Root color="red" mb="3">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error.message}</Callout.Text>
        </Callout.Root>
      )}

      {pendingApps.length > 0 && (
        <div className={styles.apps}>
          <Flex align="center" gap="2" mb="2">
            <Text size="3" weight="bold">ใบสมัครรอตรวจสอบ</Text>
            <Badge color="amber" size="2">{pendingApps.length}</Badge>
          </Flex>
          {pendingApps.map((a) => (
            <div key={a.customerId} className={styles.appRow}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <Text as="div" weight="medium">{a.name} <Text size="1" color="gray">· {a.phone}</Text></Text>
                <Text as="div" size="2" color="gray">ช่องทางขาย: {a.channel}</Text>
                {a.note && <Text as="div" size="2" color="gray">ข้อความ: {a.note}</Text>}
                <Text as="div" size="1" color="gray">
                  บัญชี {a.providers.map((p) => (p === "line" ? "LINE" : "Google")).join("/")} ({a.accountName}{a.email ? ` · ${a.email}` : ""}) · ส่งเมื่อ {dt(a.submittedAt)}
                </Text>
              </div>
              {owner && (
                <Flex gap="2">
                  <Button size="2" onClick={() => setModal({ kind: "approve", app: a })}>อนุมัติ</Button>
                  <Button size="2" variant="soft" color="red" onClick={() => setModal({ kind: "reject", app: a })}>ปฏิเสธ</Button>
                </Flex>
              )}
            </div>
          ))}
        </div>
      )}

      <AffiliateSettings />

      <Flex align="center" justify="between" mt="5" mb="2" gap="3" wrap="wrap">
        <Text size="3" weight="bold">รายชื่อนายหน้า</Text>
        {pendingPay > 0 && <Badge color="blue" size="2">ค่าคอมรอจ่ายรวม {formatPrice(pendingPay)}</Badge>}
      </Flex>

      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>นายหน้า</th>
              <th>รหัส</th>
              <th>อัตราคอม</th>
              <th className={styles.num}>ออเดอร์</th>
              <th className={styles.num}>ยอดขาย</th>
              <th className={styles.num}>รอจ่าย</th>
              <th className={styles.num}>จ่ายแล้ว</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {!data &&
              Array.from({ length: 3 }, (_, i) => (
                <tr key={i}><td colSpan={8}><Skeleton height="28px" /></td></tr>
              ))}
            {data?.affiliates.map((a) => (
              <tr key={a.id}>
                <td>
                  <Flex direction="column" gap="1">
                    <Text weight="medium">{a.name}</Text>
                    <Flex gap="2" align="center">
                      <Badge color={STATUS[a.status].color} size="1">{STATUS[a.status].label}</Badge>
                      {a.username && <Text size="1" color="gray">@{a.username}</Text>}
                    </Flex>
                  </Flex>
                </td>
                <td><span className={styles.code}>{a.code}</span></td>
                <td>
                  {rateText(a.effectiveRate)}
                  {!a.rate && <Text size="1" color="gray"> (ค่าเริ่มต้น)</Text>}
                </td>
                <td className={styles.num}>{a.stats.pending.orders + a.stats.approved.orders + a.stats.paid.orders}</td>
                <td className={styles.num}>{formatPrice(a.stats.sales)}</td>
                <td className={styles.num}><b>{formatPrice(a.stats.approved.amount)}</b></td>
                <td className={styles.num}>{formatPrice(a.stats.paid.amount)}</td>
                <td className={styles.num}>
                  <Flex gap="1" justify="end">
                    <Button size="1" variant="soft" onClick={() => setModal({ kind: "detail", row: a })}>รายละเอียด</Button>
                    {owner && (
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger>
                          <IconButton size="1" variant="ghost" color="gray" aria-label="เมนู"><MoreHorizontal size={16} /></IconButton>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content align="end">
                          <DropdownMenu.Item onSelect={() => setModal({ kind: "edit", row: a })}><Pencil size={14} /> แก้ไข</DropdownMenu.Item>
                          {a.status === "invited" || !a.username ? (
                            <DropdownMenu.Item onSelect={() => reinvite(a)}><Link2 size={14} /> ออกลิงก์เชิญใหม่</DropdownMenu.Item>
                          ) : (
                            <DropdownMenu.Item onSelect={() => reinvite(a)}><Link2 size={14} /> ออกลิงก์ตั้งรหัสผ่านใหม่</DropdownMenu.Item>
                          )}
                          {a.status === "active" && <DropdownMenu.Item onSelect={() => setStatus(a, "suspended")}>ระงับบัญชี</DropdownMenu.Item>}
                          {a.status === "suspended" && <DropdownMenu.Item onSelect={() => setStatus(a, "active")}>เปิดใช้งานอีกครั้ง</DropdownMenu.Item>}
                          <DropdownMenu.Separator />
                          <DropdownMenu.Item color="red" onSelect={() => setModal({ kind: "delete", row: a })}><Trash2 size={14} /> ลบ</DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Root>
                    )}
                  </Flex>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.affiliates.length && <div className={styles.empty}>ยังไม่มีนายหน้า — กด “เชิญนายหน้า” เพื่อสร้างลิงก์สมัคร</div>}
      </div>

      {modal?.kind === "invite" && <InviteDialog onClose={() => setModal(null)} onCreated={(name, url) => { mutate(); setModal({ kind: "link", name, url }); }} />}
      {modal?.kind === "approve" && <ApproveDialog app={modal.app} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === "reject" && <RejectDialog app={modal.app} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === "link" && <LinkDialog name={modal.name} url={modal.url} onClose={() => setModal(null)} />}
      {modal?.kind === "edit" && <EditDialog row={modal.row} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === "detail" && <DetailDialog row={modal.row} owner={owner} onClose={() => setModal(null)} onChanged={() => mutate()} />}
      {modal?.kind === "delete" && <DeleteDialog row={modal.row} onClose={() => setModal(null)} onDone={done} />}
    </>
  );
}

/* ── ตั้งค่าเริ่มต้นของระบบ ───────────────────────── */
function AffiliateSettings() {
  const form = useSettingsSection("affiliate");
  return (
    <SectionPage form={form} title="ตั้งค่าระบบนายหน้า" description="เปิด/ปิดระบบ และอัตราคอมเริ่มต้น (ตั้งเฉพาะรายคนได้ตอนเชิญหรือแก้ไข)">
      {({ affiliate: af }) => {
        const set = (patch: Partial<typeof af>) => form.update({ affiliate: { ...af, ...patch } });
        return (
          <SettingsCard
            icon={Wallet}
            title="คอมมิชชันนายหน้า"
            description="ลูกค้าที่เข้าผ่านลิงก์นายหน้าแล้วสั่งซื้อ จะถูกบันทึกให้นายหน้าคนนั้น"
            action={<Switch checked={af.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label="เปิดระบบนายหน้า" />}
          >
            {af.enabled ? (
              <>
                <div className={styles.settingsRow}>
                  <div>
                    <Text as="div" size="2" mb="1" weight="medium">อัตราคอมเริ่มต้น</Text>
                    <RateFields value={af} onChange={(r) => set({ mode: r.mode, percent: r.percent, fixed: r.fixed })} />
                  </div>
                  <div>
                    <Text as="div" size="2" mb="1" weight="medium">ลิงก์นายหน้ามีผลกี่วัน</Text>
                    <TextField.Root
                      type="number" inputMode="numeric" min={1} max={90} aria-label="จำนวนวันที่ลิงก์มีผล"
                      value={String(af.windowDays)}
                      onChange={(e) => set({ windowDays: e.target.value === "" ? 0 : Math.round(Number(e.target.value)) })}
                    >
                      <TextField.Slot side="right">วัน</TextField.Slot>
                    </TextField.Root>
                  </div>
                </div>
                <Text as="label" size="2" mt="3" style={{ display: "block" }}>
                  <Flex gap="2" align="center">
                    <Switch checked={af.applyOpen} onCheckedChange={(applyOpen) => set({ applyOpen })} />
                    เปิดรับสมัครนายหน้าจากหน้า “บัญชีของฉัน” (ลูกค้าส่งใบสมัคร ร้านอนุมัติ)
                  </Flex>
                </Text>
                <Hint>
                  คิดจากยอดสินค้าอย่างเดียว (ไม่รวมค่าส่ง/ค่าธรรมเนียม COD) · ออเดอร์โอนเงินนับคอมเมื่อชำระแล้ว ส่วนเก็บเงินปลายทางนับเมื่อจัดส่งแล้ว ·
                  ถ้าลูกค้ากดลิงก์แล้วกลับมาสั่งซื้อภายใน {af.windowDays} วัน ก็นับให้นายหน้าคนนั้น (ลิงก์ล่าสุดชนะ)
                </Hint>
              </>
            ) : (
              <Text size="2" color="gray">ปิดอยู่ — ลิงก์นายหน้าจะไม่คิดคอม</Text>
            )}
          </SettingsCard>
        );
      }}
    </SectionPage>
  );
}

function RateFields({ value, onChange }: { value: AffiliateRate; onChange: (r: AffiliateRate) => void }) {
  return (
    <>
      <SegmentedControl.Root size="2" value={value.mode} onValueChange={(mode) => onChange({ ...value, mode: mode as AffiliateRate["mode"] })} style={{ width: "100%", marginBottom: 8 }}>
        <SegmentedControl.Item value="percent">% ของยอดสินค้า</SegmentedControl.Item>
        <SegmentedControl.Item value="fixed">บาทต่อออเดอร์</SegmentedControl.Item>
      </SegmentedControl.Root>
      {value.mode === "percent" ? (
        <TextField.Root type="number" inputMode="decimal" min={0} max={50} step="0.5" aria-label="คอมเป็นเปอร์เซ็นต์" value={String(value.percent)}
          onChange={(e) => onChange({ ...value, percent: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) })}>
          <TextField.Slot side="right">%</TextField.Slot>
        </TextField.Root>
      ) : (
        <TextField.Root type="number" inputMode="numeric" min={0} max={10000} aria-label="คอมเป็นบาท" value={String(value.fixed)}
          onChange={(e) => onChange({ ...value, fixed: e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value))) })}>
          <TextField.Slot side="right">บาท</TextField.Slot>
        </TextField.Root>
      )}
    </>
  );
}

/* ── เชิญ ───────────────────────── */
function InviteDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string, url: string) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [custom, setCustom] = useState(false);
  const [rate, setRate] = useState<AffiliateRate>({ mode: "percent", percent: 5, fixed: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const res = await api<{ affiliate: Row; inviteToken: string }>("/admin/affiliates", {
        body: { name, code: code.trim() || undefined, rate: custom ? rate : undefined },
      });
      onCreated(res.affiliate.name, inviteUrl(res.inviteToken));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="480px">
        <Dialog.Title>เชิญนายหน้า</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">สร้างลิงก์สมัครให้นายหน้า ส่งทาง LINE หรืออีเมล เขาจะตั้งชื่อผู้ใช้และรหัสผ่านเอง</Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <label>
              <Text as="div" size="2" mb="1" weight="medium">ชื่อนายหน้า</Text>
              <TextField.Root autoFocus required maxLength={60} placeholder="เช่น คุณแพรว" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              <Text as="div" size="2" mb="1" weight="medium">รหัสนายหน้า (ไม่บังคับ)</Text>
              <TextField.Root maxLength={20} placeholder="เว้นว่าง = สุ่มให้ เช่น PRAEW" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
              <Text as="div" size="1" color="gray" mt="1">ใช้ในลิงก์ ?ref=รหัส — A-Z และ 0-9 ความยาว 3–20 ตัว</Text>
            </label>
            <Text as="label" size="2">
              <Flex gap="2" align="center"><Switch checked={custom} onCheckedChange={setCustom} /> ตั้งอัตราคอมเฉพาะคนนี้ (ไม่ใช้ค่าเริ่มต้นของร้าน)</Flex>
            </Text>
            {custom && <RateFields value={rate} onChange={setRate} />}
            {error && <Callout.Root color="red" size="1"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
          </Flex>
          <Flex gap="3" mt="4" justify="end">
            <Button type="button" variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
            <Button type="submit" loading={busy}>สร้างลิงก์เชิญ</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function LinkDialog({ name, url, onClose }: { name: string; url: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Content maxWidth="520px">
        <Dialog.Title>ลิงก์สำหรับ {name}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="3">ส่งลิงก์นี้ให้นายหน้า ใช้ได้ครั้งเดียวและหมดอายุใน 7 วัน — ลิงก์จะไม่แสดงอีก ถ้าหายให้ออกลิงก์ใหม่</Dialog.Description>
        <div className={styles.linkBox}>
          <span style={{ flex: 1 }}>{url}</span>
          <Button size="1" variant="soft" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "คัดลอกแล้ว" : "คัดลอก"}
          </Button>
        </div>
        <Flex mt="4" justify="end"><Button onClick={onClose}>เสร็จสิ้น</Button></Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}

/* ── แก้ไข ───────────────────────── */
function EditDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: (m: string) => void }) {
  const [name, setName] = useState(row.name);
  const [code, setCode] = useState(row.code);
  const [custom, setCustom] = useState(!!row.rate);
  const [rate, setRate] = useState<AffiliateRate>(row.rate ?? row.effectiveRate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/affiliates/${row.id}`, { method: "PATCH", body: { name, code, rate: custom ? rate : null } });
      onDone(`บันทึก ${name.trim()} แล้ว`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="480px">
        <Dialog.Title>แก้ไขนายหน้า</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">แก้อัตราคอมมีผลกับออเดอร์ใหม่เท่านั้น ออเดอร์ที่สั่งไปแล้วใช้อัตราเดิม ณ ตอนนั้น</Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <label><Text as="div" size="2" mb="1" weight="medium">ชื่อ</Text>
              <TextField.Root required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label><Text as="div" size="2" mb="1" weight="medium">รหัสนายหน้า</Text>
              <TextField.Root required maxLength={20} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
              <Text as="div" size="1" color="gray" mt="1">เปลี่ยนรหัส = ลิงก์เก่าที่นายหน้าแชร์ไปแล้วจะใช้ไม่ได้</Text></label>
            <Text as="label" size="2">
              <Flex gap="2" align="center"><Switch checked={custom} onCheckedChange={setCustom} /> ตั้งอัตราคอมเฉพาะคนนี้</Flex>
            </Text>
            {custom && <RateFields value={rate} onChange={setRate} />}
            {error && <Callout.Root color="red" size="1"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
          </Flex>
          <Flex gap="3" mt="4" justify="end">
            <Button type="button" variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
            <Button type="submit" loading={busy}>บันทึก</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

/* ── รายละเอียด + จ่ายคอม ───────────────────────── */
function DetailDialog({ row, owner, onClose, onChanged }: { row: Row; owner: boolean; onClose: () => void; onChanged: () => void }) {
  const { data, mutate } = useAdmin<Detail>(`/affiliates/${row.id}`);
  const [paying, setPaying] = useState(false);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const a = data?.affiliate ?? row;

  async function pay() {
    setPaying(true);
    setMsg(undefined);
    try {
      const res = await api<{ amount: number; orders: number }>(`/admin/affiliates/${row.id}/payout`, { body: { note: note || undefined } });
      setMsg({ ok: true, text: `บันทึกการจ่ายคอม ${formatPrice(res.amount)} (${res.orders} ออเดอร์) แล้ว` });
      setNote("");
      await mutate();
      onChanged();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setPaying(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Content maxWidth="760px">
        <Dialog.Title>{a.name} <span className={styles.code}>{a.code}</span></Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="3">อัตราคอม {rateText(a.effectiveRate)} · ค่าคอมรอจ่าย {formatPrice(a.stats.approved.amount)} · จ่ายแล้ว {formatPrice(a.stats.paid.amount)}</Dialog.Description>

        {data?.affiliate && (
          <div className={styles.linkBox} style={{ marginBottom: 12 }}>
            <Flex align="center" gap="2">
              {payoutBank(data.affiliate) && <BankLogo name={payoutBank(data.affiliate)} size={28} />}
              <Text size="2">ข้อมูลรับเงิน: {payoutText(data.affiliate)}</Text>
            </Flex>
          </div>
        )}

        {owner && (
          <Flex gap="2" align="center" mb="3" wrap="wrap">
            <TextField.Root style={{ flex: 1, minWidth: 180 }} placeholder="หมายเหตุการโอน (ไม่บังคับ)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button disabled={a.stats.approved.amount <= 0} loading={paying} onClick={pay}>
              <Wallet size={16} /> จ่ายค่าคอม {formatPrice(a.stats.approved.amount)}
            </Button>
          </Flex>
        )}
        {owner && <Text as="div" size="1" color="gray" mb="3">กดหลังจากโอนเงินให้นายหน้าแล้ว — ระบบจะทำเครื่องหมายว่าจ่ายแล้วกับออเดอร์ที่ถึงเงื่อนไข</Text>}
        {msg && (
          <Callout.Root color={msg.ok ? "green" : "red"} size="1" mb="3">
            <Callout.Icon>{msg.ok ? <Check size={16} /> : <AlertCircle size={16} />}</Callout.Icon>
            <Callout.Text>{msg.text}</Callout.Text>
          </Callout.Root>
        )}

        <Text as="div" size="2" weight="bold" mb="1">ออเดอร์ที่พามา</Text>
        <div className={styles.wrap} style={{ maxHeight: 260, overflowY: "auto" }}>
          <table className={styles.table}>
            <thead><tr><th>ออเดอร์</th><th>วันที่</th><th>สถานะ</th><th className={styles.num}>ยอดสินค้า</th><th className={styles.num}>คอม</th><th>ค่าคอม</th></tr></thead>
            <tbody>
              {data?.orders.map((o) => (
                <tr key={o.orderNo}>
                  <td><span className={styles.code}>{o.orderNo}</span></td>
                  <td>{dt(o.createdAt)}</td>
                  <td>{orderStatusLabel[o.status]}{o.method === "cod" && " · COD"}</td>
                  <td className={styles.num}>{formatPrice(o.subtotal)}</td>
                  <td className={styles.num}>{formatPrice(o.commission)}</td>
                  <td><Badge color={commissionColor[o.state]} size="1">{commissionLabel[o.state]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && !data.orders.length && <div className={styles.empty}>ยังไม่มีออเดอร์</div>}
          {!data && <div className={styles.empty}>กำลังโหลด…</div>}
        </div>

        {!!data?.payouts.length && (
          <>
            <Text as="div" size="2" weight="bold" mt="4" mb="1">ประวัติการจ่าย</Text>
            <div className={styles.wrap} style={{ maxHeight: 160, overflowY: "auto" }}>
              <table className={styles.table}>
                <thead><tr><th>วันที่</th><th className={styles.num}>จำนวนเงิน</th><th className={styles.num}>ออเดอร์</th><th>โดย</th><th>หมายเหตุ</th></tr></thead>
                <tbody>
                  {data.payouts.map((p) => (
                    <tr key={p.id}><td>{dt(p.at)}</td><td className={styles.num}>{formatPrice(p.amount)}</td><td className={styles.num}>{p.orders}</td><td>{p.by}</td><td>{p.note}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <Flex mt="4" justify="end"><Button variant="soft" color="gray" onClick={onClose}>ปิด</Button></Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function payoutBank(a: object): string {
  const p = (a as { payout?: { method: string; bankName: string } | null }).payout;
  return p?.method === "bank" ? p.bankName : "";
}

function payoutText(a: Row & { payout?: { method: string; bankName: string; accountName: string; accountNo: string } | null }) {
  const p = a.payout;
  if (!p) return "นายหน้ายังไม่ได้กรอก";
  return `${p.method === "promptpay" ? "พร้อมเพย์" : p.bankName} ${p.accountNo} (${p.accountName})`;
}

/* ── ลบ ───────────────────────── */
function DeleteDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function del() {
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/affiliates/${row.id}`, { method: "DELETE" });
      onDone(`ลบ ${row.name} แล้ว`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <AlertDialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialog.Content maxWidth="440px">
        <AlertDialog.Title>ลบ {row.name}?</AlertDialog.Title>
        <AlertDialog.Description size="2">ลบได้เฉพาะนายหน้าที่ยังไม่มีออเดอร์ ถ้ามีออเดอร์แล้วให้ใช้ “ระงับบัญชี” แทน</AlertDialog.Description>
        {error && <Callout.Root color="red" size="1" mt="3"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
        <Flex gap="3" mt="4" justify="end">
          <Button variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button color="red" loading={busy} onClick={del}>ลบ</Button>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

function ApproveDialog({ app, onClose, onDone }: { app: Application; onClose: () => void; onDone: (m: string) => void }) {
  const [code, setCode] = useState("");
  const [custom, setCustom] = useState(false);
  const [rate, setRate] = useState<AffiliateRate>({ mode: "percent", percent: 5, fixed: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/affiliates/applications/${app.customerId}/approve`, { body: { code: code.trim() || undefined, rate: custom ? rate : undefined } });
      onDone(`อนุมัติ ${app.name} แล้ว — เข้าหน้านายหน้าได้ด้วย LINE/Google ที่สมัครไว้`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="460px">
        <Dialog.Title>อนุมัติ {app.name}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">ระบบจะสร้างบัญชีนายหน้าให้ทันที เขาเข้าสู่ระบบด้วย LINE/Google เดียวกับที่สมัคร ไม่ต้องตั้งรหัสผ่าน</Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <label>
              <Text as="div" size="2" mb="1" weight="medium">รหัสนายหน้า (ไม่บังคับ)</Text>
              <TextField.Root maxLength={20} placeholder="เว้นว่าง = สุ่มให้" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            </label>
            <Text as="label" size="2">
              <Flex gap="2" align="center"><Switch checked={custom} onCheckedChange={setCustom} /> ตั้งอัตราคอมเฉพาะคนนี้</Flex>
            </Text>
            {custom && <RateFields value={rate} onChange={setRate} />}
            {error && <Callout.Root color="red" size="1"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
          </Flex>
          <Flex gap="3" mt="4" justify="end">
            <Button type="button" variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
            <Button type="submit" loading={busy}>อนุมัติ</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function RejectDialog({ app, onClose, onDone }: { app: Application; onClose: () => void; onDone: (m: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function submit() {
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/affiliates/applications/${app.customerId}/reject`, { body: { note } });
      onDone(`ปฏิเสธใบสมัครของ ${app.name} แล้ว`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <AlertDialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialog.Content maxWidth="440px">
        <AlertDialog.Title>ปฏิเสธใบสมัคร {app.name}?</AlertDialog.Title>
        <AlertDialog.Description size="2" mb="3">ผู้สมัครจะเห็นสถานะ “ไม่ผ่าน” พร้อมเหตุผลที่คุณใส่ และสมัครใหม่ได้</AlertDialog.Description>
        <TextField.Root placeholder="เหตุผล (ไม่บังคับ)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <Callout.Root color="red" size="1" mt="3"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
        <Flex gap="3" mt="4" justify="end">
          <Button variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button color="red" loading={busy} onClick={submit}>ปฏิเสธ</Button>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/* ── คู่มือใช้งาน (พับเก็บได้) ── */
function Guide() {
  return (
    <details className={styles.guide}>
      <summary>
        <BookOpen size={18} aria-hidden />
        <b>คู่มือการใช้งานระบบนายหน้า</b>
        <Text size="1" color="gray">ขั้นตอนตั้งค่า เพิ่มนายหน้า กติกาค่าคอม และการจ่ายเงิน</Text>
        <ChevronDown size={18} className={styles.guideChev} aria-hidden />
      </summary>
      <div className={styles.guideBody}>
        <section>
          <h3>1. ตั้งค่าครั้งแรก</h3>
          <ol>
            <li>เปิดสวิตช์ <b>คอมมิชชันนายหน้า</b> ในส่วน “ตั้งค่าระบบนายหน้า” ด้านล่าง</li>
            <li>เลือกอัตราคอมเริ่มต้น (<b>% ของยอดสินค้า</b> หรือ <b>บาทต่อออเดอร์</b>) และจำนวนวันที่ลิงก์มีผล (ค่าเริ่มต้น 7 วัน)</li>
            <li>ถ้าอยากให้ลูกค้าสมัครเองได้ เปิดสวิตช์ <b>เปิดรับสมัครนายหน้าจากหน้า “บัญชีของฉัน”</b> ด้วย</li>
          </ol>
        </section>
        <section>
          <h3>2. เพิ่มนายหน้า (2 วิธี)</h3>
          <p><b>วิธี A — ร้านเชิญเอง:</b></p>
          <ol>
            <li>กด <b>เชิญนายหน้า</b> ใส่ชื่อ (รหัสนายหน้าและอัตราคอมเฉพาะคนไม่บังคับ)</li>
            <li>คัดลอก <b>ลิงก์เชิญ</b> ส่งให้นายหน้า (ใช้ได้ครั้งเดียว) เขาเปิดลิงก์แล้วตั้ง username/รหัสผ่าน หรือผูก LINE/Google ก็ได้</li>
            <li>ลิงก์หลุดหรือหมดอายุ: เมนู <b>…</b> ที่แถวนายหน้า → ส่งลิงก์เชิญใหม่</li>
          </ol>
          <p><b>วิธี B — ลูกค้าสมัครเอง:</b></p>
          <ol>
            <li>ลูกค้าล็อกอินด้วย LINE/Google → หน้า <b>บัญชีของฉัน</b> → <b>สมัครเป็นนายหน้า</b></li>
            <li>ใบสมัครขึ้นในกล่องสีเหลือง <b>“ใบสมัครรอตรวจสอบ”</b> บนสุดของหน้านี้ → กด <b>อนุมัติ</b> หรือ <b>ปฏิเสธ</b> (ใส่เหตุผลได้)</li>
            <li>อนุมัติแล้ว เขากด <b>เข้าหน้านายหน้า</b> จากหน้าบัญชีได้เลย ไม่ต้องตั้งรหัสผ่านเพิ่ม</li>
          </ol>
        </section>
        <section>
          <h3>3. นายหน้าทำอะไรได้บ้าง</h3>
          <ul>
            <li>เข้าที่ <code>/affiliate/login</code> (username/รหัสผ่าน หรือ LINE/Google)</li>
            <li>สร้างลิงก์ <b>ร้าน / สินค้า / ตะกร้า</b> พร้อม QR — ลิงก์ตะกร้าใส่สินค้าและจำนวนให้ลูกค้าเลย เหมาะปักตอนไลฟ์</li>
            <li>ดูยอดขาย ค่าคอมรอจ่าย/จ่ายแล้ว และออเดอร์ของตัวเอง (ไม่เห็นข้อมูลส่วนตัวลูกค้า)</li>
            <li>กรอก <b>บัญชีรับเงินค่าคอม</b> ไว้ให้ร้านโอน</li>
          </ul>
        </section>
        <section>
          <h3>4. กติกาค่าคอม</h3>
          <ul>
            <li>คิดจาก <b>ยอดสินค้าอย่างเดียว</b> ไม่รวมค่าส่งและค่าธรรมเนียม COD</li>
            <li>ลูกค้ากดลิงก์แล้วสั่งภายในจำนวนวันที่ตั้งไว้ → เป็นของนายหน้าคนนั้น ถ้ากดหลายลิงก์ <b>คนล่าสุดชนะ</b></li>
            <li>โอนเงิน: นับคอมเมื่อ <b>ชำระแล้ว</b> · เก็บเงินปลายทาง: นับเมื่อ <b>จัดส่งแล้ว</b> · ยกเลิก/หมดอายุ: ไม่ได้คอม</li>
            <li>อัตราคอมถูกบันทึกในออเดอร์ตอนสั่ง แก้อัตราภายหลังไม่กระทบออเดอร์เก่า</li>
          </ul>
        </section>
        <section>
          <h3>5. จ่ายค่าคอม</h3>
          <ol>
            <li>กด <b>รายละเอียด</b> ที่แถวนายหน้า → ดูยอดรอจ่ายและบัญชีรับเงิน</li>
            <li>โอนเงินให้นายหน้านอกระบบ</li>
            <li>กด <b>จ่ายค่าคอม</b> → ระบบติดป้ายออเดอร์ที่ถึงเกณฑ์ว่า “จ่ายแล้ว” และบันทึกประวัติ</li>
          </ol>
        </section>
        <section>
          <h3>6. อื่นๆ</h3>
          <ul>
            <li><b>ระงับ</b>: ลิงก์เลิกให้ผลและเข้าระบบไม่ได้ (เปิดใหม่ได้) · <b>ลบ</b>: ได้เฉพาะคนที่ยังไม่มีออเดอร์</li>
            <li>อนุมัติ จ่ายค่าคอม และแก้ไข ทำได้เฉพาะ <b>เจ้าของร้าน</b> พนักงานดูได้อย่างเดียว</li>
          </ul>
        </section>
      </div>
    </details>
  );
}
