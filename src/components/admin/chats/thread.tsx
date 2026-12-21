/* eslint-disable @next/next/no-img-element -- media/sticker URLs from LINE & Meta are external or auth-proxied */
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { ArrowLeft, Ban, Check, Clock, Download, MapPin, PanelRight, RotateCcw, SendHorizontal } from "lucide-react";
import { Avatar } from "./avatar";
import { CHANNELS, ChannelIcon, replyNotice } from "./channels";
import { dayKey, dayLabel, initial, shortTime, timeFmt, type Conversation, type Message } from "./chat-types";
import styles from "./chats.module.css";

type Props = {
  conv: Conversation;
  messages: Message[];
  hasMore: boolean;
  onLoadMore: () => void;
  onBack: () => void;
  onSend: (text: string) => Promise<void>;
  onStatus: (status: "open" | "done") => Promise<void>;
  onTogglePanel: () => void;
};

export function Thread({ conv, messages, hasMore, onLoadMore, onBack, onSend, onStatus, onTogglePanel }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // อยู่ล่างสุด → เลื่อนตามข้อความใหม่
  const [statusBusy, setStatusBusy] = useState(false);
  const lastId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  async function changeStatus(s: "open" | "done") {
    setStatusBusy(true);
    try {
      await onStatus(s);
    } finally {
      setStatusBusy(false);
    }
  }

  return (
    <>
      <header className={styles.threadHead}>
        <IconButton variant="ghost" color="gray" className={styles.back} onClick={onBack} aria-label="กลับไปรายการแชท">
          <ArrowLeft size={20} />
        </IconButton>
        <Avatar conv={conv} size={42} />
        <div className={styles.threadTitle}>
          <span className={styles.threadName}>{conv.name}</span>
          <span className={styles.threadSub}>
            <ChannelIcon channel={conv.channel} size={12} />
            {CHANNELS[conv.channel].label}
            {conv.contact.phone && ` · ${conv.contact.phone}`}
          </span>
        </div>
        <div className={styles.threadActions}>
          {conv.blocked && <span className={styles.blockedTag}><Ban size={12} /> บล็อกร้าน</span>}
          <Tooltip content="ข้อมูลลูกค้า">
            <IconButton variant="ghost" color="gray" size="2" onClick={onTogglePanel} aria-label="แสดง/ซ่อนข้อมูลลูกค้า">
              <PanelRight size={18} />
            </IconButton>
          </Tooltip>
          {conv.status === "done" ? (
            <Button variant="soft" color="gray" loading={statusBusy} onClick={() => changeStatus("open")}>
              <RotateCcw size={15} /> เปิดเคสอีกครั้ง
            </Button>
          ) : (
            <Button variant="outline" color="gray" highContrast loading={statusBusy} onClick={() => changeStatus("done")}>
              <Check size={15} /> ปิดเคส
            </Button>
          )}
        </div>
      </header>

      <div
        className={styles.messages}
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {hasMore ? (
          <div className={styles.loadMore}>
            <Button size="1" variant="soft" color="gray" onClick={() => { stick.current = false; onLoadMore(); }}>
              โหลดข้อความก่อนหน้า
            </Button>
          </div>
        ) : (
          <div className={styles.eventLine}><span>เริ่มคุยครั้งแรก {shortTime(conv.createdAt)}</span></div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayKey(new Date(prev.at)) !== dayKey(new Date(m.at));
          // จัดกลุ่มข้อความติดกันจากฝั่งเดียวกัน (ภายใน 3 นาที) — แสดงเวลา/ผู้ส่งที่ข้อความสุดท้ายของกลุ่ม
          const next = messages[i + 1];
          const lastOfGroup =
            !next || next.type === "event" || next.direction !== m.direction || next.sentBy !== m.sentBy || new Date(next.at).getTime() - new Date(m.at).getTime() > 180_000;
          return (
            <div key={m.id}>
              {newDay && <div className={styles.dayDivider}><span>{dayLabel(m.at)}</span></div>}
              <Bubble m={m} showMeta={lastOfGroup} />
            </div>
          );
        })}
      </div>

      <Composer
        disabled={conv.blocked || conv.replyMode === "closed"}
        placeholder={conv.blocked ? "ลูกค้าบล็อกร้านอยู่ ส่งข้อความไม่ได้" : conv.replyMode === "closed" ? "รอให้ลูกค้าทักกลับมาก่อน" : undefined}
        notice={replyNotice(conv.replyMode)}
        onSend={async (t) => {
          stick.current = true;
          await onSend(t);
        }}
      />
    </>
  );
}

function Bubble({ m, showMeta }: { m: Message; showMeta: boolean }) {
  if (m.type === "event") {
    return (
      <div className={styles.eventLine}>
        <span>{m.text} · {timeFmt.format(new Date(m.at))}</span>
      </div>
    );
  }

  let body: React.ReactNode;
  let bare = false; // ไม่มีกรอบ (รูป/สติกเกอร์)
  switch (m.type) {
    case "image":
      bare = Boolean(m.mediaUrl);
      body = m.mediaUrl ? (
        <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer"><img className={styles.image} src={m.mediaUrl} alt="รูปภาพ" loading="lazy" /></a>
      ) : "📷 รูปภาพ";
      break;
    case "sticker":
      bare = Boolean(m.sticker);
      body = m.sticker ? (
        <img className={styles.sticker} src={`https://stickershop.line-scdn.net/stickershop/v1/sticker/${m.sticker.stickerId}/android/sticker.png`} alt="สติกเกอร์" loading="lazy" />
      ) : "😊 สติกเกอร์";
      break;
    case "video":
    case "audio":
    case "file":
      body = (
        <a className={styles.fileLink} href={m.mediaUrl} target="_blank" rel="noopener noreferrer">
          <span className={styles.fileIcon}><Download size={16} /></span>
          <span>
            {m.type === "video" ? "วิดีโอ" : m.type === "audio" ? "ข้อความเสียง" : m.fileName ?? "ไฟล์"}
            <small>กดเพื่อเปิดดู</small>
          </span>
        </a>
      );
      break;
    case "location":
      body = m.location ? (
        <a className={styles.fileLink} href={`https://www.google.com/maps?q=${m.location.latitude},${m.location.longitude}`} target="_blank" rel="noopener noreferrer">
          <span className={styles.fileIcon}><MapPin size={16} /></span>
          <span>
            {m.location.title ?? "ตำแหน่งที่ตั้ง"}
            {m.location.address && <small>{m.location.address}</small>}
          </span>
        </a>
      ) : "📍 ตำแหน่งที่ตั้ง";
      break;
    default:
      body = m.text;
  }

  const out = m.direction === "out";
  const time = m.pending ? "กำลังส่ง…" : timeFmt.format(new Date(m.at));
  return (
    <div className={styles.msgRow} data-dir={m.direction} data-tail={showMeta}>
      {/* ขาออก: [เวลา] [ข้อความ] [ผู้ตอบ] — ขาเข้า: [ข้อความ] [เวลา] */}
      {out && (
        <span className={styles.msgMeta} data-hidden={!showMeta}>
          {!m.pending && <span>{m.via === "external" ? "ตอบจากแอป" : "ส่งแล้ว"}</span>}
          <span>{time}</span>
        </span>
      )}
      <div className={styles.bubble} data-bare={bare} data-pending={m.pending}>{body}</div>
      {out ? (
        <span className={styles.agent} data-hidden={!showMeta} title={m.sentBy ?? "ร้าน"}>
          {initial(m.sentBy ?? "ร้าน")}
        </span>
      ) : (
        <span className={styles.msgMeta} data-hidden={!showMeta}>{time}</span>
      )}
    </div>
  );
}

function Composer({
  disabled,
  placeholder,
  notice,
  onSend,
}: {
  disabled: boolean;
  placeholder?: string;
  notice: ReturnType<typeof replyNotice>;
  onSend: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const ref = useRef<HTMLTextAreaElement>(null);

  // ขยายตามข้อความ (สูงสุด ~6 บรรทัด)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [text]);

  async function submit() {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setError(undefined);
    setText("");
    try {
      await onSend(value);
    } catch (e) {
      setText(value); // คืนข้อความให้แก้แล้วส่งใหม่
      setError((e as Error).message);
    } finally {
      setSending(false);
      ref.current?.focus();
    }
  }

  return (
    <div className={styles.composer}>
      {notice && (
        <p className={styles.notice} data-tone={notice.tone}>
          <Clock size={13} /> {notice.text}
        </p>
      )}
      {error && <Text as="p" size="1" color="red" mb="2">{error}</Text>}
      <form
        className={styles.composerBox}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <textarea
          ref={ref}
          rows={1}
          value={text}
          disabled={disabled}
          placeholder={placeholder ?? "พิมพ์ข้อความ… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          maxLength={5000}
        />
        <IconButton type="submit" size="3" radius="full" disabled={disabled || !text.trim()} loading={sending} aria-label="ส่งข้อความ">
          <SendHorizontal size={18} />
        </IconButton>
      </form>
    </div>
  );
}
