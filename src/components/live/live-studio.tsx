"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Flex,
  Text,
  TextArea,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, Check, ExternalLink, Plus, Radio, RefreshCw, Trash2 } from "lucide-react";
import { api, swrFetcher } from "@/lib/api";
import { BasketEditor } from "./basket-editor";
import { BrowserBroadcast } from "./browser-broadcast";
import { CopyBox } from "./copy-box";
import { STATUS, blank, toDraft, type Draft, type Live, type Product } from "./live-types";
import styles from "./live.module.css";

/** จัดการห้องไลฟ์ — ใช้ทั้งหลังบ้าน (base=/admin/lives) และพอร์ทัลนายหน้า (base=/affiliate/lives) */
export function LiveStudio({ base, settingsHint }: { base: string; settingsHint?: React.ReactNode }) {
  const { data, mutate } = useSWR<{ lives: Live[]; enabled: boolean; ingest: boolean }>(base, swrFetcher, { refreshInterval: 15_000 });
  const products = useSWR<{ products: Product[] }>(`${base}/products`, swrFetcher).data?.products ?? [];
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const cur = data?.lives.find((l) => l.id === editing);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const open = (l: Live | "new") => {
    setEditing(l === "new" ? "new" : l.id);
    setDraft(l === "new" ? blank : toDraft(l));
    setError(undefined);
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      await mutate();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const payload = { ...draft, featuredSku: draft.featuredSku || undefined };
  const save = () =>
    run(async () => {
      if (editing === "new") {
        const r = await api<{ live: Live }>(base, { body: payload });
        setEditing(r.live.id);
      } else {
        await api(`${base}/${editing}`, { method: "PUT", body: payload });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  const act = (path: string, method = "POST") => run(() => api(`${base}/${editing}${path}`, { method, body: method === "POST" ? {} : undefined }));

  if (data && !data.enabled) {
    return (
      <Callout.Root color="amber">
        <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
        <Callout.Text>{settingsHint ?? "ระบบไลฟ์ยังไม่เปิดใช้งาน — ติดต่อร้านเพื่อขอเปิดสิทธิ์"}</Callout.Text>
      </Callout.Root>
    );
  }

  if (editing) {
    const link = cur ? `${origin}/live/${cur.id}` : "";
    const live = cur?.status === "live";
    return (
      <div className={styles.editor}>
        <Flex justify="between" align="center" gap="3" wrap="wrap">
          <Button variant="ghost" onClick={() => setEditing(null)}>← กลับไปรายการ</Button>
          {cur && <Badge color={STATUS[cur.status].color} size="2">{STATUS[cur.status].label}</Badge>}
        </Flex>

        {error && <Callout.Root color="red"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}

        <div className={styles.field}>
          <Text size="2" weight="medium">ชื่อห้องไลฟ์</Text>
          <TextField.Root value={draft.title} maxLength={80} placeholder="เช่น เสื้อโปโลเด็ก ลดพิเศษคืนนี้" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <div className={styles.field}>
          <Text size="2" weight="medium">รายละเอียด (ไม่บังคับ)</Text>
          <TextArea value={draft.description} maxLength={300} rows={2} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </div>

        <div className={styles.field}>
          <Text size="2" weight="medium">ช่องสัญญาณไลฟ์</Text>
          <TextField.Root placeholder="วางลิงก์ไลฟ์ YouTube / Facebook / .m3u8" value={draft.sourceUrl} onChange={(e) => setDraft({ ...draft, sourceUrl: e.target.value })} />
          <Text size="1" color="gray">
            {data?.ingest ? "ถ้าจะไลฟ์ผ่านระบบของร้าน (OBS) ให้เว้นว่างไว้ แล้วดู stream key หลังสร้างห้อง" : "ร้านยังไม่ได้เชื่อมระบบสตรีมของเว็บ — ไลฟ์จาก YouTube/Facebook แล้ววางลิงก์ที่นี่ได้เลย"}
          </Text>
        </div>

        <BasketEditor products={products} draft={draft} setDraft={setDraft} />

        <div className={styles.actions}>
          <Button onClick={save} disabled={busy || !draft.title.trim()}>
            {saved ? <><Check size={14} /> บันทึกแล้ว</> : live ? "อัปเดตตะกร้าให้ผู้ชม" : editing === "new" ? "สร้างห้องไลฟ์" : "บันทึก"}
          </Button>
        </div>

        {cur && (
          <>
            <div className={styles.field}>
              <Text size="2" weight="medium">ลิงก์ให้คนดู</Text>
              <CopyBox value={link} label="ลิงก์ไลฟ์" />
              <Flex gap="2">
                <Button asChild size="1" variant="soft"><a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> เปิดหน้าไลฟ์</a></Button>
              </Flex>
            </div>

            {!draft.sourceUrl && (
              <div className={styles.field}>
                {cur.whipUrl ? (
                  <BrowserBroadcast whipUrl={cur.whipUrl} live={cur.status === "live"} onGoLive={() => act("/start")} />
                ) : (
                  <Text size="1" color="gray">ไลฟ์จากกล้องมือถือ/คอมในหน้านี้ จะใช้ได้เมื่อร้านเชื่อมระบบสตรีมของเว็บแล้ว (ตอนนี้ใช้ลิงก์ YouTube/Facebook แทนได้)</Text>
                )}
              </div>
            )}

            {cur.ingestUrl && !draft.sourceUrl && (
              <div className={styles.field}>
                <Text size="2" weight="medium">ส่งสัญญาณจาก OBS</Text>
                <Text size="1" color="gray">OBS → Settings → Stream → Service เลือก “Custom” แล้วใส่ค่าด้านล่าง</Text>
                <CopyBox value={cur.ingestUrl} label="Server" />
                <CopyBox value={cur.streamKey} label="Stream key" />
                <Button size="1" variant="ghost" color="gray" disabled={busy} onClick={() => act("/reset-key")} style={{ justifySelf: "start" }}><RefreshCw size={13} /> สร้าง stream key ใหม่</Button>
              </div>
            )}

            <div className={styles.actions}>
              {live ? (
                <Button color="red" disabled={busy} onClick={() => act("/end")}><Radio size={14} /> จบไลฟ์</Button>
              ) : (
                <Button color="green" disabled={busy} onClick={() => act("/start")}><Radio size={14} /> {cur.status === "ended" ? "เริ่มไลฟ์อีกครั้ง" : "เริ่มไลฟ์"}</Button>
              )}
              {!live && (
                <AlertDialog.Root>
                  <AlertDialog.Trigger><Button color="red" variant="soft" disabled={busy}><Trash2 size={14} /> ลบห้อง</Button></AlertDialog.Trigger>
                  <AlertDialog.Content maxWidth="400px">
                    <AlertDialog.Title>ลบห้องไลฟ์นี้?</AlertDialog.Title>
                    <AlertDialog.Description size="2">ลิงก์ของห้องนี้จะใช้ไม่ได้อีก</AlertDialog.Description>
                    <Flex gap="3" mt="4" justify="end">
                      <AlertDialog.Cancel><Button variant="soft" color="gray">ยกเลิก</Button></AlertDialog.Cancel>
                      <AlertDialog.Action><Button color="red" onClick={() => run(async () => { await api(`${base}/${editing}`, { method: "DELETE" }); setEditing(null); })}>ลบ</Button></AlertDialog.Action>
                    </Flex>
                  </AlertDialog.Content>
                </AlertDialog.Root>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={styles.list}>
      <Flex justify="between" align="center" gap="3">
        <Text size="2" color="gray">สร้างห้อง ปักตะกร้าสินค้า แล้วเริ่มไลฟ์ — ผู้ชมกด “หยิบ” แล้วสั่งซื้อได้ทันที</Text>
        <Button onClick={() => open("new")}><Plus size={14} /> สร้างห้องไลฟ์</Button>
      </Flex>
      {!data ? (
        <Text color="gray">กำลังโหลด…</Text>
      ) : data.lives.length ? (
        data.lives.map((l) => (
          <div key={l.id} className={styles.row}>
            <div>
              <b>{l.title}</b>
              <small>ตะกร้า {l.basket.length} รายการ</small>
            </div>
            <Badge color={STATUS[l.status].color}>{STATUS[l.status].label}</Badge>
            <Button variant="soft" onClick={() => open(l)}>จัดการ</Button>
          </div>
        ))
      ) : (
        <div className={styles.empty}>ยังไม่มีห้องไลฟ์ — กด “สร้างห้องไลฟ์” เพื่อเริ่ม</div>
      )}
    </div>
  );
}
