"use client";

import { Spinner, Text, TextField } from "@radix-ui/themes";
import { CheckCircle2, MessageCircle, Search, UserRound, X } from "lucide-react";
import { chatLabel } from "@/lib/chat-labels";
import { Avatar } from "./avatar";
import { CHANNELS, ChannelIcon, type Channel } from "./channels";
import { shortTime, type Conversation, type ListRes } from "./chat-types";
import styles from "./chats.module.css";

export type ListView = "open" | "unread" | "done" | "all";

type Props = {
  data?: ListRes;
  /** หน้าแรก + หน้าที่โหลดเพิ่ม */
  conversations?: Conversation[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  error?: Error;
  loading: boolean;
  selected: string | null;
  q: string;
  onQ: (q: string) => void;
  view: ListView;
  onView: (v: ListView) => void;
  channel: Channel | "all";
  onChannel: (c: Channel | "all") => void;
  onOpen: (id: string) => void;
};

const VIEWS: { key: ListView; label: string }[] = [
  { key: "open", label: "เปิดอยู่" },
  { key: "unread", label: "ยังไม่อ่าน" },
  { key: "done", label: "ปิดแล้ว" },
  { key: "all", label: "ทั้งหมด" },
];

export function ConversationList({ data, conversations, hasMore, loadingMore, onLoadMore, error, loading, selected, q, onQ, view, onView, channel, onChannel, onOpen }: Props) {
  const count = (v: ListView) => (v === "open" ? data?.openCount : v === "unread" ? data?.unreadCount : undefined);

  return (
    <aside className={styles.list}>
      <div className={styles.listHead}>
        <div className={styles.listTitle}>
          <h2>กล่องข้อความ</h2>
          <div className={styles.channelFilter} role="radiogroup" aria-label="กรองตามช่องทาง">
            {(Object.keys(CHANNELS) as Channel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                role="radio"
                aria-checked={channel === ch}
                title={`${CHANNELS[ch].label}${data && !data.channels[ch] ? " (ยังไม่ได้เชื่อม)" : ""}`}
                data-off={data ? !data.channels[ch] : undefined}
                onClick={() => onChannel(channel === ch ? "all" : ch)}
              >
                <ChannelIcon channel={ch} size={16} />
              </button>
            ))}
          </div>
        </div>
        <TextField.Root size="2" placeholder="ค้นหาชื่อลูกค้า" value={q} onChange={(e) => onQ(e.target.value)}>
          <TextField.Slot><Search size={15} /></TextField.Slot>
          {q && (
            <TextField.Slot>
              <button type="button" className={styles.clearBtn} onClick={() => onQ("")} aria-label="ล้างคำค้น"><X size={14} /></button>
            </TextField.Slot>
          )}
        </TextField.Root>
        <div className={styles.views} role="tablist">
          {VIEWS.map((v) => (
            <button key={v.key} type="button" role="tab" aria-selected={view === v.key} onClick={() => onView(v.key)}>
              {v.label}
              {count(v.key) ? <span className={styles.viewCount} data-hot={v.key === "unread"}>{count(v.key)}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div
        className={styles.listBody}
        onScroll={(e) => {
          const el = e.currentTarget;
          // ใกล้ล่างสุด → โหลดหน้าถัดไป
          if (hasMore && !loadingMore && el.scrollHeight - el.scrollTop - el.clientHeight < 240) onLoadMore();
        }}
      >
        {error && !data ? (
          <div className={styles.emptyList}>
            <Text size="2" color="red">โหลดรายการแชทไม่ได้: {error.message}</Text>
          </div>
        ) : loading && !data ? (
          <div className={styles.center}><Spinner /></div>
        ) : !conversations?.length ? (
          <div className={styles.emptyList}>
            {view === "open" && !q && channel === "all" ? <CheckCircle2 size={30} /> : <MessageCircle size={30} />}
            <Text size="2">
              {q || channel !== "all" ? "ไม่พบแชทที่ตรงเงื่อนไข" : view === "open" ? "ตอบครบทุกแชทแล้ว 🎉" : view === "unread" ? "อ่านครบทุกข้อความแล้ว" : view === "done" ? "ยังไม่มีเคสที่ปิด" : "ยังไม่มีข้อความจากลูกค้า"}
            </Text>
          </div>
        ) : (
          conversations.map((c) => {
            const labels = c.labels.map(chatLabel).filter(Boolean);
            const lastBy = c.lastMessage?.direction === "out" ? c.lastMessage.sentBy : undefined;
            return (
              <button key={c.id} type="button" className={styles.item} data-active={c.id === selected} data-unread={c.unread > 0} onClick={() => onOpen(c.id)}>
                <Avatar conv={c} />
                <span className={styles.itemText}>
                  <span className={styles.itemTop}>
                    <span className={styles.itemName}>{c.name}</span>
                    <span className={styles.itemTime}>{shortTime(c.lastMessage?.at)}</span>
                  </span>
                  <span className={styles.itemBottom}>
                    <span className={styles.itemPreview}>
                      {c.lastMessage?.direction === "out" && "คุณ: "}
                      {c.lastMessage?.text}
                    </span>
                    {c.unread > 0 && <span className={styles.unread}>{c.unread > 99 ? "99+" : c.unread}</span>}
                  </span>
                  {(labels.length > 0 || lastBy || c.status === "done") && (
                    <span className={styles.itemChips}>
                      {c.status === "done" ? (
                        <span className={styles.chip}><CheckCircle2 size={12} /> ปิดเคสแล้ว</span>
                      ) : lastBy ? (
                        <span className={styles.chip}><UserRound size={12} /> {lastBy}</span>
                      ) : null}
                      {labels.length > 0 && (
                        <span className={styles.chip}>
                          <span className={styles.labelDots}>
                            {labels.slice(0, 3).map((l) => <span key={l!.key} data-color={l!.color} />)}
                          </span>
                          {labels.length === 1 ? labels[0]!.name : `${labels.length} ป้าย`}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </button>
            );
          })
        )}
        {conversations?.length && hasMore ? (
          <div className={styles.listMore}>
            <button type="button" onClick={onLoadMore} disabled={loadingMore}>
              {loadingMore ? <Spinner size="1" /> : null}
              {loadingMore ? "กำลังโหลด…" : "โหลดแชทเพิ่ม"}
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
