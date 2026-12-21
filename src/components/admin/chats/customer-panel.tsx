/* eslint-disable @next/next/no-img-element -- order item images may be external */
"use client";

import NextLink from "next/link";
import { useState } from "react";
import { Badge, Button, IconButton, Spinner, Text, TextArea, TextField } from "@radix-ui/themes";
import { ChevronDown, ExternalLink, Phone, ShoppingBag, StickyNote, Tag, UserRound, X } from "lucide-react";
import { CHAT_LABELS } from "@/lib/chat-labels";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusLabel } from "@/lib/types";
import { useAdmin } from "../use-admin";
import { Avatar } from "./avatar";
import { CHANNELS } from "./channels";
import { dateFmt, whenText, type Conversation, type OrdersRes } from "./chat-types";
import styles from "./chats.module.css";

export type ConversationPatch = Partial<{ status: "open" | "done"; phone: string; note: string; labels: string[] }>;

type Props = {
  conv: Conversation;
  onPatch: (patch: ConversationPatch) => Promise<void>;
  onClose: () => void;
};

export function CustomerPanel({ conv, onPatch, onClose }: Props) {
  return (
    <aside className={styles.panel} aria-label="ข้อมูลลูกค้า">
      <div className={styles.panelHead}>
        <Avatar conv={conv} size={56} />
        <div className={styles.panelWho}>
          <span className={styles.panelName}>{conv.name}</span>
          <span className={styles.threadSub}>{CHANNELS[conv.channel].label}</span>
          <span className={styles.panelBadges}>
            {conv.status === "done" ? <Badge color="gray">ปิดเคสแล้ว</Badge> : <Badge color="green">เปิดเคสอยู่</Badge>}
            {conv.blocked && <Badge color="red">บล็อกร้าน</Badge>}
          </span>
        </div>
        <IconButton variant="ghost" color="gray" className={styles.panelClose} onClick={onClose} aria-label="ปิดแผงข้อมูลลูกค้า">
          <X size={18} />
        </IconButton>
      </div>

      <div className={styles.panelBody}>
        {/* key ตามห้อง → ฟอร์มรีเซ็ตเมื่อเปลี่ยนแชท */}
        <Section icon={UserRound} title="ข้อมูลลูกค้า">
          <ContactForm key={conv.id} conv={conv} onPatch={onPatch} />
        </Section>
        <Section icon={Tag} title="ป้ายกำกับ" count={conv.labels.length || undefined}>
          <Labels conv={conv} onPatch={onPatch} />
        </Section>
        <Section icon={ShoppingBag} title="ประวัติการสั่งซื้อ">
          <Orders conv={conv} />
        </Section>
      </div>
    </aside>
  );
}

function Section({ icon: Icon, title, count, children }: { icon: typeof Tag; title: string; count?: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={styles.section}>
      <button type="button" className={styles.sectionHead} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon size={16} />
        <span>{title}</span>
        {count ? <span className={styles.sectionCount}>{count}</span> : null}
        <ChevronDown size={16} className={styles.sectionChevron} />
      </button>
      {open && <div className={styles.sectionBody}>{children}</div>}
    </section>
  );
}

function ContactForm({ conv, onPatch }: Pick<Props, "conv" | "onPatch">) {
  const [phone, setPhone] = useState(conv.contact.phone);
  const [note, setNote] = useState(conv.contact.note);
  const [saving, setSaving] = useState<"phone" | "note">();
  const [error, setError] = useState<string>();

  async function save(field: "phone" | "note", value: string) {
    if (value.trim() === conv.contact[field]) return;
    setSaving(field);
    setError(undefined);
    try {
      await onPatch({ [field]: value.trim() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(undefined);
    }
  }

  const windowEnd = conv.channel !== "line" && conv.lastInboundAt ? new Date(new Date(conv.lastInboundAt).getTime() + 86_400_000) : null;

  return (
    <dl className={styles.facts}>
      <dt>เริ่มคุย</dt>
      <dd>{dateFmt.format(new Date(conv.createdAt))}</dd>
      <dt>ทักล่าสุด</dt>
      <dd>{conv.lastInboundAt ? whenText(conv.lastInboundAt) : "—"}</dd>
      {windowEnd && (
        <>
          <dt>ตอบได้ถึง</dt>
          {/* replyMode คำนวณจาก server — ไม่ใช้นาฬิกาเครื่องตอน render */}
          <dd data-warn={conv.replyMode !== "response"}>
            {conv.replyMode === "response"
              ? whenText(windowEnd.toISOString())
              : conv.replyMode === "human_agent"
                ? "เกิน 24 ชม. (ต้องใช้ Human Agent)"
                : "เกิน 7 วัน — รอลูกค้าทักก่อน"}
          </dd>
        </>
      )}
      {conv.status === "done" && conv.closedBy && (
        <>
          <dt>ปิดเคสโดย</dt>
          <dd>{conv.closedBy}</dd>
        </>
      )}
      <dt className={styles.factFull}><Phone size={13} /> เบอร์โทร</dt>
      <dd className={styles.factFull}>
        <TextField.Root
          size="2"
          inputMode="tel"
          placeholder="ใส่เบอร์เพื่อดูออเดอร์ของลูกค้า"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          onBlur={() => save("phone", phone)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        >
          {saving === "phone" && <TextField.Slot side="right"><Spinner size="1" /></TextField.Slot>}
        </TextField.Root>
      </dd>
      <dt className={styles.factFull}><StickyNote size={13} /> โน้ต</dt>
      <dd className={styles.factFull}>
        <TextArea
          size="2"
          rows={3}
          placeholder="เช่น ไซส์ที่ลูกค้าใส่ประจำ, ส่งของให้ใคร"
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => save("note", note)}
        />
        {saving === "note" && <Text size="1" color="gray">กำลังบันทึก…</Text>}
      </dd>
      {error && <dd className={styles.factFull}><Text size="1" color="red">{error}</Text></dd>}
    </dl>
  );
}

function Labels({ conv, onPatch }: Pick<Props, "conv" | "onPatch">) {
  const [busy, setBusy] = useState(false);
  async function toggle(key: string) {
    setBusy(true);
    const next = conv.labels.includes(key) ? conv.labels.filter((l) => l !== key) : [...conv.labels, key];
    try {
      await onPatch({ labels: next });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.labelPicker}>
      {CHAT_LABELS.map((l) => (
        <button key={l.key} type="button" disabled={busy} aria-pressed={conv.labels.includes(l.key)} data-color={l.color} onClick={() => toggle(l.key)}>
          <span className={styles.labelDot} data-color={l.color} />
          {l.name}
        </button>
      ))}
    </div>
  );
}

function Orders({ conv }: { conv: Conversation }) {
  const { data, isLoading } = useAdmin<OrdersRes>(conv.contact.phone ? `/chats/${encodeURIComponent(conv.id)}/orders?p=${conv.contact.phone}` : null);

  if (!conv.contact.phone) {
    return <Text as="p" size="2" color="gray">ใส่เบอร์โทรลูกค้าด้านบน ระบบจะดึงออเดอร์ที่ใช้เบอร์นี้มาแสดง</Text>;
  }
  if (isLoading && !data) return <Spinner />;
  if (!data?.orders.length) return <Text as="p" size="2" color="gray">ยังไม่มีออเดอร์จากเบอร์ {conv.contact.phone}</Text>;

  return (
    <>
      <div className={styles.orderSummary}>
        <span><b>{data.count}</b> ออเดอร์</span>
        <span>ยอดซื้อ <b>{formatPrice(data.spent)}</b></span>
      </div>
      <div className={styles.orders}>
        {data.orders.map((o) => (
          <NextLink key={o.orderNo} href={`/admin/orders/${o.orderNo}`} className={styles.order}>
            <span className={styles.orderTop}>
              <span className={styles.orderNo}>{o.orderNo}</span>
              <Badge size="1" color={orderStatusColor[o.status]}>{orderStatusLabel[o.status]}</Badge>
            </span>
            <span className={styles.orderItem}>
              {o.firstItem?.image && <img src={o.firstItem.image} alt="" />}
              <span>
                {o.firstItem?.name ?? "สินค้า"}
                {o.itemCount > 1 && <small> และอีก {o.itemCount - 1} ชิ้น</small>}
              </span>
            </span>
            <span className={styles.orderBottom}>
              <span>{dateFmt.format(new Date(o.createdAt))}{o.tracking ? ` · ${o.tracking}` : ""}</span>
              <b>{formatPrice(o.total)}</b>
            </span>
          </NextLink>
        ))}
      </div>
      <Button variant="ghost" size="1" asChild mt="2">
        <NextLink href={`/admin/orders?q=${conv.contact.phone}`}>ดูออเดอร์ทั้งหมด <ExternalLink size={12} /></NextLink>
      </Button>
    </>
  );
}
