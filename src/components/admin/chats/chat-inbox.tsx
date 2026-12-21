"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { Button, Callout, Spinner, Text } from "@radix-ui/themes";
import { Info, MessagesSquare } from "lucide-react";
import { api } from "@/lib/api";
import { useAdmin } from "../use-admin";
import { ChannelIcon, type Channel } from "./channels";
import { ConversationList, type ListView } from "./conversation-list";
import { CustomerPanel, type ConversationPatch } from "./customer-panel";
import { Thread } from "./thread";
import type { Conversation, ListRes, Message, ThreadRes } from "./chat-types";
import styles from "./chats.module.css";

/** แผงข้อมูลลูกค้า: auto = จอกว้างแสดง / จอแคบซ่อน */
type PanelMode = "auto" | "open" | "closed";

export function ChatInbox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = params.get("c");
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const [view, setView] = useState<ListView>("open");
  const [channel, setChannel] = useState<Channel | "all">("all");
  const [panel, setPanel] = useState<PanelMode>("auto");

  const sp = new URLSearchParams();
  if (query) sp.set("q", query);
  if (view === "unread") sp.set("unread", "1");
  if (view === "open" || view === "done") sp.set("status", view);
  if (channel !== "all") sp.set("channel", channel);
  const { data, error, mutate: mutateList, isLoading } = useAdmin<ListRes>(`/chats?${sp}`, {
    refreshInterval: 5_000,
    keepPreviousData: true,
  });
  const ready = data?.channels;
  const noChannel = ready && !ready.line && !ready.messenger && !ready.instagram;

  const open = (id: string | null) => router.replace(id ? `${pathname}?c=${encodeURIComponent(id)}` : pathname, { scroll: false });
  const togglePanel = () =>
    setPanel((p) => {
      // จอกว้างค่าเริ่มต้นคือแสดง → กดแล้วซ่อน, จอแคบกลับกัน
      const wide = window.matchMedia("(min-width: 1280px)").matches;
      const visible = p === "open" || (p === "auto" && wide);
      return visible ? "closed" : "open";
    });

  return (
    <>
      {noChannel && (
        <Callout.Root color="amber" mb="3">
          <Callout.Icon><Info size={16} /></Callout.Icon>
          <Callout.Text>
            ยังไม่ได้เชื่อมช่องทางแชท — ตั้งค่า LINE หรือ Facebook / Instagram ที่{" "}
            <NextLink href="/admin/settings/integrations">ตั้งค่า &gt; การเชื่อมต่อ</NextLink>
          </Callout.Text>
        </Callout.Root>
      )}

      <div className={styles.inbox} data-full-bleed data-thread={Boolean(selected)} data-panel={selected ? panel : "closed"}>
        <ConversationList
          data={data}
          error={error}
          loading={isLoading}
          selected={selected}
          q={q}
          onQ={setQ}
          view={view}
          onView={setView}
          channel={channel}
          onChannel={setChannel}
          onOpen={open}
        />
        {selected ? (
          <ConversationView key={selected} id={selected} onBack={() => open(null)} onChanged={() => void mutateList()} onTogglePanel={togglePanel} onClosePanel={() => setPanel("closed")} />
        ) : (
          <section className={styles.thread}>
            <div className={styles.placeholder}>
              <span className={styles.placeholderIcon}><MessagesSquare size={30} /></span>
              <Text size="3" weight="medium">เลือกแชทเพื่อเริ่มตอบลูกค้า</Text>
              <Text size="2" color="gray">ข้อความจาก LINE, Facebook และ Instagram รวมอยู่ที่นี่</Text>
              <span className={styles.placeholderChannels}>
                <ChannelIcon channel="line" size={22} />
                <ChannelIcon channel="messenger" size={22} />
                <ChannelIcon channel="instagram" size={22} />
              </span>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function ConversationView({
  id,
  onBack,
  onChanged,
  onTogglePanel,
  onClosePanel,
}: {
  id: string;
  onBack: () => void;
  onChanged: () => void;
  onTogglePanel: () => void;
  onClosePanel: () => void;
}) {
  const [limit, setLimit] = useState(50);
  const path = `/chats/${encodeURIComponent(id)}`;
  const { data, error, mutate } = useAdmin<ThreadRes>(`${path}?limit=${limit}`, { refreshInterval: 3_000, keepPreviousData: true });
  const [pending, setPending] = useState<Message[]>([]);
  const conv = data?.conversation;
  const unread = conv?.unread ?? 0;

  // เปิดอ่านแล้ว
  useEffect(() => {
    if (unread > 0) api(`/admin${path}/read`, { body: {} }).then(() => onChanged()).catch(() => {});
  }, [unread, path, onChanged]);

  async function send(text: string) {
    const temp: Message = { id: `tmp-${Date.now()}`, direction: "out", type: "text", text, at: new Date().toISOString(), pending: true };
    setPending((p) => [...p, temp]);
    try {
      await api(`/admin${path}/messages`, { body: { text } });
      await mutate();
      onChanged();
    } finally {
      setPending((p) => p.filter((m) => m !== temp));
    }
  }

  async function patch(body: ConversationPatch) {
    const res = await api<{ conversation: Conversation }>(`/admin${path}`, { method: "PATCH", body });
    await mutate((d) => d && { ...d, conversation: res.conversation }, { revalidate: body.status !== undefined });
    onChanged();
  }

  if (error) {
    return (
      <section className={styles.thread}>
        <div className={styles.placeholder}>
          <Text color="red" size="2">{error.message}</Text>
          <Button variant="soft" onClick={onBack}>กลับ</Button>
        </div>
      </section>
    );
  }
  if (!conv) {
    return (
      <section className={styles.thread}>
        <div className={styles.center}><Spinner /></div>
      </section>
    );
  }

  return (
    <>
      <section className={styles.thread}>
        <Thread
          conv={conv}
          messages={[...data.messages, ...pending]}
          hasMore={data.hasMore}
          onLoadMore={() => setLimit((l) => Math.min(l + 50, 500))}
          onBack={onBack}
          onSend={send}
          onStatus={(status) => patch({ status })}
          onTogglePanel={onTogglePanel}
        />
      </section>
      <CustomerPanel conv={conv} onPatch={patch} onClose={onClosePanel} />
    </>
  );
}
