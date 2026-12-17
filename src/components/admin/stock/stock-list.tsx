"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge, Box, Button, Card, Checkbox, Flex, Switch, Table, Text, TextField } from "@radix-ui/themes";
import { QrCode, ScanLine, Search } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { AdjustDialog } from "./adjust-dialog";
import type { StockItem } from "./types";

export function StockList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const low = params.get("low") === "1";
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const qs = new URLSearchParams();
  if (low) qs.set("low", "1");
  if (q) qs.set("q", q);
  const { data, mutate } = useAdmin<{ items: StockItem[] }>(`/stock?${qs}`, { keepPreviousData: true });

  const go = (next: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    router.replace(`${pathname}?${sp}`);
  };
  const toggle = (sku: string, on: boolean) => setSelected((s) => (on ? [...s, sku] : s.filter((x) => x !== sku)));

  return (
    <>
      <AdminPageHeader
        title="สต็อกสินค้า"
        subtitle="สต็อกแยกตาม SKU (สี/ลาย/ไซส์) · ออเดอร์ที่ยังไม่ชำระจะจองสต็อกไว้แล้ว"
        actions={
          <>
            <Button variant="soft" asChild><NextLink href="/admin/scan"><ScanLine size={16} /> สแกนเพิ่ม/ลด</NextLink></Button>
            <Button variant="soft" disabled={!selected.length} asChild={selected.length > 0}>
              {selected.length > 0 ? (
                <a href={`/admin/print/labels?skus=${encodeURIComponent(selected.join(","))}`} target="_blank" rel="noopener noreferrer">
                  <QrCode size={16} /> พิมพ์ป้าย QR ({selected.length})
                </a>
              ) : (
                <span><QrCode size={16} /> พิมพ์ป้าย QR</span>
              )}
            </Button>
          </>
        }
      />

      <Flex gap="3" mb="3" align="center" wrap="wrap">
        <form onSubmit={(e) => { e.preventDefault(); go({ q: search.trim() || undefined }); }} style={{ flex: "1 1 240px", maxWidth: 360 }}>
          <TextField.Root placeholder="ค้นหา SKU / ชื่อสินค้า / สี" value={search} onChange={(e) => setSearch(e.target.value)}>
            <TextField.Slot><Search size={14} /></TextField.Slot>
          </TextField.Root>
        </form>
        <Text as="label" size="2">
          <Flex gap="2" align="center"><Switch checked={low} onCheckedChange={(v) => go({ low: v ? "1" : undefined })} color="red" /> เฉพาะใกล้หมด</Flex>
        </Text>
      </Flex>

      <Card>
        <Box style={{ overflowX: "auto" }}>
          <Table.Root size="1">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell width="32px">
                  <Checkbox
                    checked={!!data?.items.length && selected.length === data.items.length}
                    onCheckedChange={(v) => setSelected(v ? data?.items.map((i) => i.sku) ?? [] : [])}
                    aria-label="เลือกทั้งหมด"
                  />
                </Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>สินค้า</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>SKU</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">ราคา</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">คงเหลือ</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data?.items.map((i) => {
                const isLow = i.stock <= i.lowStock;
                return (
                  <Table.Row key={i.sku} align="center">
                    <Table.Cell><Checkbox checked={selected.includes(i.sku)} onCheckedChange={(v) => toggle(i.sku, v === true)} aria-label={`เลือก ${i.sku}`} /></Table.Cell>
                    <Table.Cell>
                      <NextLink href={`/admin/products/${i.productId}`}><Text size="2">{i.name}</Text></NextLink>
                      <Text as="p" size="1" color="gray">{i.color}{i.pattern ? ` · ${i.pattern}` : ""} · ไซส์ {i.size}</Text>
                    </Table.Cell>
                    <Table.Cell><Text size="1" style={{ fontFamily: "var(--code-font-family)" }}>{i.sku}</Text></Table.Cell>
                    <Table.Cell justify="end">{formatPrice(i.price)}</Table.Cell>
                    <Table.Cell justify="end">
                      <Flex gap="2" justify="end" align="center">
                        {isLow && <Badge color="red">{i.stock <= 0 ? "หมด" : "ใกล้หมด"}</Badge>}
                        <Text weight="bold">{i.stock}</Text>
                      </Flex>
                    </Table.Cell>
                    <Table.Cell justify="end"><Button size="1" variant="soft" onClick={() => setEditing(i)}>ปรับ</Button></Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Root>
        </Box>
        {data?.items.length === 0 && <Text as="p" size="2" color="gray" m="3">{low ? "ไม่มีสินค้าใกล้หมด 🎉" : "ไม่พบสินค้า"}</Text>}
      </Card>

      <AdjustDialog
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={(it) => {
          setEditing(it);
          mutate();
        }}
      />
    </>
  );
}
