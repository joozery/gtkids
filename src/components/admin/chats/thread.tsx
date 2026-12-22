/* eslint-disable @next/next/no-img-element -- media/sticker URLs from LINE & Meta are external or auth-proxied */
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button, IconButton, Spinner, Text, Tooltip } from "@radix-ui/themes";
import { ArrowLeft, Ban, Check, Clock, Download, FileText, MapPin, PanelRight, Paperclip, RotateCcw, SendHorizontal, X } from "lucide-react";
import { Avatar } from "./avatar";
import { CHANNELS, ChannelIcon, replyNotice } from "./channels";
import { dayKey, dayLabel, initial, shortTime, timeFmt, type Conversation, type Message } from "./chat-types";
import styles from "./chats.module.css";

type Props = {
  conv: Conversation;
  messages: Message[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => Promise<void>;
  onSendFile: (file: File) => Promise<void>;
  onBack: () => void;
  onSend: (text: string) => Promise<void>;
  onStatus: (status: "open" | "done") => Promise<void>;
  onTogglePanel: () => void;
};

export function Thread({ conv, messages, hasMore, loadingMore, onLoadMore, onSendFile, onBack, onSend, onStatus, onTogglePanel }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // อยู่ล่างสุด → เลื่อนตามข้อความใหม่
  const anchor = useRef<{ height: number; top: number } | null>(null); // ตำแหน่งก่อนโหลดข้อความเก่า
  const [statusBusy, setStatusBusy] = useState(false);
  const lastId = messages.at(-1)?.id;
  const firstId = messages[0]?.id;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  // เติมข้อความเก่าด้านบนแล้ว → คงตำแหน่งที่กำลังอ่านไว้ (ไม่กระโดด)
  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchor.current;
    if (!el || !a) return;
    el.scrollTop = el.scrollHeight - a.height + a.top;
    anchor.current = null;
  }, [firstId]);

  const busy = useRef(false);
  function loadOlder() {
    const el = scroller.current;
    if (!el || busy.current || loadingMore || !hasMore) return;
    busy.current = true;
    stick.current = false;
    anchor.current = { height: el.scrollHeight, top: el.scrollTop };
    onLoadMore()
      .catch(() => {
        anchor.current = null;
      })
      .finally(() => {
        busy.current = false;
      });
  }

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
          if (el.scrollTop < 150) loadOlder();
        }}
      >
        {hasMore ? (
          <div className={styles.loadMore}>
            <Button size="1" variant="soft" color="gray" onClick={loadOlder} disabled={loadingMore}>
              {loadingMore && <Spinner size="1" />}
              {loadingMore ? "กำลังโหลด…" : "โหลดข้อความก่อนหน้า"}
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
        onSendFile={async (f) => {
          stick.current = true;
          await onSendFile(f);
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
      body = !m.mediaUrl ? (
        <span className={styles.fileLink}>
          <span className={styles.fileIcon}><FileText size={16} /></span>
          <span>{m.fileName ?? "ไฟล์"}</span>
        </span>
      ) : (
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

const ACCEPT = "image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip";
const FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/zip",
];
const MAX_FILE = 10 * 1024 * 1024;

function Composer({
  disabled,
  placeholder,
  notice,
  onSend,
  onSendFile,
}: {
  disabled: boolean;
  placeholder?: string;
  notice: ReturnType<typeof replyNotice>;
  onSend: (text: string) => Promise<void>;
  onSendFile: (file: File) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ file: File; preview?: string }>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const ref = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  // ขยายตามข้อความ (สูงสุด ~6 บรรทัด)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [text]);

  async function pick(raw: File | undefined) {
    if (!raw) return;
    setError(undefined);
    try {
      const ready = raw.type.startsWith("image/") ? await shrinkImage(raw) : raw;
      if (!ready.type.startsWith("image/") && !FILE_TYPES.includes(ready.type)) {
        throw new Error("รองรับรูป และไฟล์ PDF, Word, Excel, TXT, CSV, ZIP");
      }
      if (ready.size > MAX_FILE) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 10MB");
      clearFile();
      setFile({ file: ready, preview: ready.type.startsWith("image/") ? URL.createObjectURL(ready) : undefined });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function clearFile() {
    setFile((f) => {
      if (f?.preview) URL.revokeObjectURL(f.preview);
      return undefined;
    });
  }

  async function submit() {
    const value = text.trim();
    if ((!value && !file) || sending) return;
    setSending(true);
    setError(undefined);
    const staged = file;
    let fileSent = !staged;
    try {
      if (staged) {
        setFile(undefined);
        await onSendFile(staged.file);
        fileSent = true;
        if (staged.preview) URL.revokeObjectURL(staged.preview);
      }
      if (value) {
        setText("");
        await onSend(value);
      }
    } catch (e) {
      // คืนสิ่งที่ยังส่งไม่สำเร็จให้แก้แล้วส่งใหม่
      if (staged && !fileSent) setFile((f) => f ?? staged);
      if (value) setText(value);
      setError((e as Error).message);
    } finally {
      setSending(false);
      ref.current?.focus();
    }
  }

  return (
    <div
      className={styles.composer}
      onDragOver={(e) => {
        if (!disabled && e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (disabled) return;
        e.preventDefault();
        void pick(e.dataTransfer.files[0]);
      }}
    >
      {notice && (
        <p className={styles.notice} data-tone={notice.tone}>
          <Clock size={13} /> {notice.text}
        </p>
      )}
      {error && <Text as="p" size="1" color="red" mb="2">{error}</Text>}
      {file && (
        <div className={styles.attachment}>
          {file.preview ? (
            <img src={file.preview} alt="" className={styles.attachThumb} />
          ) : (
            <span className={styles.attachIcon}><FileText size={18} /></span>
          )}
          <span className={styles.attachText}>
            <span>{file.file.name}</span>
            <small>{formatSize(file.file.size)}{file.preview ? " · ย่อขนาดแล้ว" : ""}</small>
          </span>
          <IconButton size="1" variant="ghost" color="gray" onClick={clearFile} disabled={sending} aria-label="เอาไฟล์ออก">
            <X size={14} />
          </IconButton>
        </div>
      )}
      <form
        className={styles.composerBox}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Tooltip content="แนบรูปหรือไฟล์">
          <IconButton type="button" size="3" variant="ghost" color="gray" radius="full" disabled={disabled || sending} onClick={() => picker.current?.click()} aria-label="แนบรูปหรือไฟล์">
            <Paperclip size={18} />
          </IconButton>
        </Tooltip>
        <textarea
          ref={ref}
          rows={1}
          value={text}
          disabled={disabled}
          placeholder={placeholder ?? (file ? "พิมพ์ข้อความเพิ่ม (ไม่บังคับ)" : "พิมพ์ข้อความ… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)")}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const img = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
            if (img && !disabled) {
              e.preventDefault();
              void pick(img);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          maxLength={5000}
        />
        <IconButton type="submit" size="3" radius="full" disabled={disabled || (!text.trim() && !file)} loading={sending} aria-label="ส่ง">
          <SendHorizontal size={18} />
        </IconButton>
      </form>
    </div>
  );
}

const formatSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * ย่อรูปเป็น JPEG ด้านยาวไม่เกิน 1600px และไม่เกิน ~1MB
 * (LINE รับรูปพรีวิวไม่เกิน 1MB · ส่งเร็วขึ้นทุกช่องทาง)
 */
async function shrinkImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("เปิดรูปนี้ไม่ได้ — ลองใช้ไฟล์ JPG หรือ PNG");
  }
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  for (const [side, quality] of [[1600, 0.85], [1280, 0.75], [1024, 0.65]] as const) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // พื้นหลังโปร่งใสของ PNG → ขาว
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && blob.size <= 1000 * 1024) {
      bitmap.close();
      return new File([blob], name, { type: "image/jpeg" });
    }
  }
  bitmap.close();
  throw new Error("รูปใหญ่เกินไป ย่อแล้วยังเกิน 1MB");
}
