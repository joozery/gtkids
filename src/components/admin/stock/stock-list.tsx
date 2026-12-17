"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, Callout, Flex, SegmentedControl, Skeleton, Text, TextField } from "@radix-ui/themes";
import { PackageSearch, QrCode, ScanLine, Search, X } from "lucide-react";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { AdjustDialog } from "./adjust-dialog";
import { ProductStockCard } from "./product-stock-card";
import { StockStats } from "./stock-stats";
import { groupByProduct, levelOf, matches, type StockFilter } from "./stock-utils";
import type { StockItem } from "./types";
import styles from "./stock.module.css";

export function StockList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // ?low=1 จากแดชบอร์ด = ตัวกรอง "ต้องเติม"
  const filter: StockFilter = params.get("low") === "1" ? "low" : ((params.get("f") as StockFilter) ?? "all");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string>();

  // โหลดทั้งหมดครั้งเดียว แล้วกรอง/ค้นหาในเครื่อง (ร้านเล็ก ตอบสนองทันที)
  const { data, mutate } = useAdmin<{ items: StockItem[] }>("/stock", { refreshInterval: 60_000 });
  const items = useMemo(() => data?.items ?? [], [data]);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let units = 0;
    for (const i of items) {
      const l = levelOf(i);
      if (l !== "ok") low++;
      if (l === "out") out++;
      units += Math.max(0, i.stock);
    }
    return { low, out, units };
  }, [items]);

  const groups = useMemo(() => {
    const visible = items.filter((i) => {
      const l = levelOf(i);
      if (filter === "low" && l === "ok") return false;
      if (filter === "out" && l !== "out") return false;
      return matches(i, q.trim());
    });
    return groupByProduct(visible);
  }, [items, filter, q]);

  function setFilter(f: StockFilter) {
    const sp = new URLSearchParams();
    if (f !== "all") sp.set("f", f);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  }

  function select(skus: string[], on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const s of skus) {
        if (on) next.add(s);
        else next.delete(s);
      }
      return next;
    });
  }

  function replaceItem(updated: StockItem) {
    mutate((d) => d && { items: d.items.map((i) => (i.sku === updated.sku ? updated : i)) }, { revalidate: false });
  }

  const labelHref = `/admin/print/labels?skus=${encodeURIComponent([...selected].join(","))}`;

  return (
    <>
      <AdminPageHeader
        title="สต็อกสินค้า"
        subtitle="จัดการจำนวนคงเหลือแยกตาม SKU (สี / ลาย / ไซส์)"
        actions={
          <>
            <Button variant="soft" asChild>
              <NextLink href="/admin/scan"><ScanLine size={16} /> สแกนรับเข้า/นำออก</NextLink>
            </Button>
            <Button variant="soft" asChild>
              <NextLink href="/admin/products/new">+ เพิ่มสินค้า</NextLink>
            </Button>
          </>
        }
      />

      {data ? (
        <StockStats skuCount={items.length} units={counts.units} low={counts.low} out={counts.out} filter={filter} onFilter={setFilter} />
      ) : (
        <Skeleton height="96px" mb="4" />
      )}

      <div className={styles.toolbar}>
        <TextField.Root className={styles.search} placeholder="ค้นหา ชื่อสินค้า / SKU / สี / ไซส์" value={q} onChange={(e) => setQ(e.target.value)}>
          <TextField.Slot><Search size={14} /></TextField.Slot>
          {q && (
            <TextField.Slot>
              <button type="button" className={styles.clear} onClick={() => setQ("")} aria-label="ล้างคำค้น"><X size={14} /></button>
            </TextField.Slot>
          )}
        </TextField.Root>
        <SegmentedControl.Root value={filter} onValueChange={(v) => setFilter(v as StockFilter)} size="2">
          <SegmentedControl.Item value="all">ทั้งหมด</SegmentedControl.Item>
          <SegmentedControl.Item value="low">ต้องเติม ({counts.low})</SegmentedControl.Item>
          <SegmentedControl.Item value="out">หมด ({counts.out})</SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>

      {error && (
        <Callout.Root color="red" size="1" mb="3">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {!data ? (
        <Flex direction="column" gap="3">
          <Skeleton height="140px" />
          <Skeleton height="140px" />
        </Flex>
      ) : groups.length === 0 ? (
        <div className={styles.empty}>
          <PackageSearch size={32} aria-hidden />
          <Text size="3" weight="medium">
            {filter === "all" ? "ไม่พบสินค้าที่ค้นหา" : filter === "low" ? "สต็อกเพียงพอทุกรายการ 🎉" : "ไม่มีสินค้าหมดสต็อก"}
          </Text>
        </div>
      ) : (
        <div className={styles.list}>
          {groups.map((g) => (
            <ProductStockCard
              key={g.productId}
              group={g}
              selected={selected}
              onSelect={select}
              onChanged={(it) => {
                setError(undefined);
                replaceItem(it);
              }}
              onOpen={setEditing}
              onError={setError}
            />
          ))}
        </div>
      )}

      {/* แถบล่างเมื่อเลือก SKU */}
      {selected.size > 0 && (
        <div className={styles.selectionBar} role="region" aria-label="รายการที่เลือก">
          <Text size="2">เลือก {selected.size} SKU</Text>
          <button type="button" className={styles.clearSel} onClick={() => setSelected(new Set())}>ล้าง</button>
          <Button size="2" asChild>
            <a href={labelHref} target="_blank" rel="noopener noreferrer"><QrCode size={16} /> พิมพ์ป้าย QR</a>
          </Button>
        </div>
      )}

      <AdjustDialog
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={(it) => {
          setEditing(it);
          replaceItem(it);
        }}
      />
    </>
  );
}
