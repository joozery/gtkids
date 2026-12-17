"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, Flex, ScrollArea, Table, Text, TextField } from "@radix-ui/themes";
import { Search } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusLabel, type OrderStatus } from "@/lib/types";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";

type Row = {
  orderNo: string;
  customer: string;
  phone: string;
  itemCount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: string;
  trackingNo?: string;
  createdAt: string;
};

const tabs: (OrderStatus | "all")[] = ["all", "payment_review", "paid", "packing", "pending_payment", "shipped", "delivered", "cancelled", "expired"];

export function OrdersList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get("status") ?? "all";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page")) || 1;
  const [search, setSearch] = useState(q);

  const qs = new URLSearchParams();
  if (status !== "all") qs.set("status", status);
  if (q) qs.set("q", q);
  qs.set("page", String(page));
  const { data } = useAdmin<{ orders: Row[]; page: number; pages: number; total: number }>(`/orders?${qs}`, {
    refreshInterval: 30_000,
    keepPreviousData: true,
  });
  const { data: counts } = useAdmin<{ statusCounts: Record<string, number> }>("/dashboard?days=1");

  const go = (next: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    if (!("page" in next)) sp.delete("page");
    router.replace(`${pathname}?${sp}`);
  };

  const fmt = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" });

  return (
    <>
      <AdminPageHeader title="ออเดอร์" subtitle={data ? `${data.total} รายการ` : undefined} />

      <ScrollArea scrollbars="horizontal" style={{ marginBottom: 12 }}>
        <Flex gap="2" pb="2">
          {tabs.map((t) => (
            <Button key={t} size="1" radius="full" variant={status === t ? "solid" : "soft"} onClick={() => go({ status: t === "all" ? undefined : t })}>
              {t === "all" ? "ทั้งหมด" : orderStatusLabel[t]}
              {t !== "all" && counts?.statusCounts[t] ? ` (${counts.statusCounts[t]})` : ""}
            </Button>
          ))}
        </Flex>
      </ScrollArea>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: search.trim() || undefined });
        }}
        style={{ maxWidth: 360, marginBottom: 12 }}
      >
        <TextField.Root placeholder="ค้นหาเลขออเดอร์ / ชื่อ / เบอร์ / เลขพัสดุ" value={search} onChange={(e) => setSearch(e.target.value)}>
          <TextField.Slot><Search size={14} /></TextField.Slot>
        </TextField.Root>
      </form>

      <Card>
        <Table.Root size="1">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>เลขออเดอร์</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>ลูกค้า</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">ยอด</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>สถานะ</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell className="hidden sm:table-cell">วันที่</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data?.orders.map((o) => (
              <Table.Row key={o.orderNo}>
                <Table.RowHeaderCell>
                  <NextLink href={`/admin/orders/${o.orderNo}`}>{o.orderNo}</NextLink>
                  {o.trackingNo && <Text as="p" size="1" color="gray">{o.trackingNo}</Text>}
                  <Text as="p" size="1" color="gray" className="sm:hidden">{fmt(o.createdAt)}</Text>
                </Table.RowHeaderCell>
                <Table.Cell>
                  <Text as="p" size="2" style={{ whiteSpace: "nowrap" }}>{o.customer}</Text>
                  <Text as="p" size="1" color="gray">{o.phone} · {o.itemCount} ชิ้น</Text>
                </Table.Cell>
                <Table.Cell justify="end">{formatPrice(o.total)}</Table.Cell>
                <Table.Cell><Badge color={orderStatusColor[o.status]}>{orderStatusLabel[o.status]}</Badge></Table.Cell>
                <Table.Cell className="hidden sm:table-cell"><Text size="1" color="gray">{fmt(o.createdAt)}</Text></Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
        {data?.orders.length === 0 && <Text as="p" size="2" color="gray" m="3">ไม่มีออเดอร์</Text>}
      </Card>

      {data && data.pages > 1 && (
        <Flex justify="center" align="center" gap="3" mt="3">
          <Button size="1" variant="soft" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>ก่อนหน้า</Button>
          <Text size="2">{page} / {data.pages}</Text>
          <Button size="1" variant="soft" disabled={page >= data.pages} onClick={() => go({ page: String(page + 1) })}>ถัดไป</Button>
        </Flex>
      )}
    </>
  );
}
