"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Flex, ScrollArea, Skeleton, Text, TextField } from "@radix-ui/themes";
import { Inbox, Search, X } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { OrderQueue } from "./order-queue";
import { OrderRow } from "./order-row";
import { groupByDay, type OrderRow as Row } from "./order-utils";
import styles from "./orders.module.css";

const tabs: (OrderStatus | "all")[] = ["all", "payment_review", "paid", "packing", "pending_payment", "shipped", "delivered", "cancelled", "expired"];

export function OrdersList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get("status") ?? "all";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page")) || 1;
  const [search, setSearch] = useState(q);
  const [now, setNow] = useState(() => Date.now());

  // นาฬิกาสำหรับนับถอยหลังเวลาชำระ
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const go = (next: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    if (!("page" in next)) sp.delete("page");
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  // ค้นหาอัตโนมัติหลังหยุดพิมพ์
  useEffect(() => {
    if (search.trim() === q) return;
    const t = setTimeout(() => go({ q: search.trim() || undefined }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go reads the latest params
  }, [search]);

  const qs = new URLSearchParams();
  if (status !== "all") qs.set("status", status);
  if (q) qs.set("q", q);
  qs.set("page", String(page));
  const { data, isLoading } = useAdmin<{ orders: Row[]; page: number; pages: number; total: number }>(`/orders?${qs}`, {
    refreshInterval: 30_000,
    keepPreviousData: true,
  });
  const { data: counts } = useAdmin<{ statusCounts: Record<string, number> }>("/dashboard?days=1", { refreshInterval: 30_000 });
  const sc = counts?.statusCounts;
  const allCount = sc ? Object.values(sc).reduce((a, b) => a + b, 0) : undefined;
  const groups = groupByDay(data?.orders ?? []);

  return (
    <>
      <AdminPageHeader title="ออเดอร์" subtitle="ติดตามและจัดการคำสั่งซื้อ — ข้อมูลอัปเดตอัตโนมัติทุก 30 วินาที" />

      <OrderQueue counts={sc} active={status} onSelect={(s) => go({ status: status === s ? undefined : s })} />

      <div className={styles.toolbar}>
        <TextField.Root className={styles.search} placeholder="ค้นหาเลขออเดอร์ / ชื่อ / เบอร์ / เลขพัสดุ" value={search} onChange={(e) => setSearch(e.target.value)}>
          <TextField.Slot><Search size={14} /></TextField.Slot>
          {search && (
            <TextField.Slot>
              <button type="button" className={styles.clear} onClick={() => setSearch("")} aria-label="ล้างคำค้น"><X size={14} /></button>
            </TextField.Slot>
          )}
        </TextField.Root>
        <ScrollArea scrollbars="horizontal" className={styles.tabsScroll}>
          <div className={styles.tabs} role="tablist" aria-label="กรองตามสถานะ">
            {tabs.map((t) => {
              const n = t === "all" ? allCount : sc?.[t];
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={status === t}
                  className={styles.tab}
                  onClick={() => go({ status: t === "all" ? undefined : t })}
                >
                  {t === "all" ? "ทั้งหมด" : orderStatusLabel[t]}
                  {n ? <span className={styles.tabCount}>{n}</span> : null}
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {isLoading && !data ? (
        <Flex direction="column" gap="2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height="76px" />)}
        </Flex>
      ) : groups.length === 0 ? (
        <div className={styles.empty}>
          <Inbox size={32} aria-hidden />
          <Text size="3" weight="medium">{q ? `ไม่พบออเดอร์ที่ตรงกับ "${q}"` : "ยังไม่มีออเดอร์ในสถานะนี้"}</Text>
          {(q || status !== "all") && (
            <Button variant="soft" size="2" onClick={() => { setSearch(""); go({ q: undefined, status: undefined }); }}>ดูออเดอร์ทั้งหมด</Button>
          )}
        </div>
      ) : (
        <div className={styles.list}>
          {groups.map((g) => (
            <section key={g.label} className={styles.group}>
              <header className={styles.groupHead}>
                <span>{g.label}</span>
                <span>{g.rows.length} ออเดอร์{g.total > 0 && <> · ขายได้ {formatPrice(g.total)}</>}</span>
              </header>
              <div className={styles.rows}>
                {g.rows.map((o) => <OrderRow key={o.orderNo} o={o} now={now} />)}
              </div>
            </section>
          ))}
        </div>
      )}

      {data && data.pages > 1 && (
        <Flex justify="between" align="center" gap="3" mt="4">
          <Text size="2" color="gray">ทั้งหมด {data.total} รายการ</Text>
          <Flex align="center" gap="3">
            <Button size="2" variant="soft" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>ก่อนหน้า</Button>
            <Text size="2">หน้า {page} / {data.pages}</Text>
            <Button size="2" variant="soft" disabled={page >= data.pages} onClick={() => go({ page: String(page + 1) })}>ถัดไป</Button>
          </Flex>
        </Flex>
      )}
    </>
  );
}
