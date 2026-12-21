"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import { Button, Callout, Select, Skeleton, Text, TextField } from "@radix-ui/themes";
import { AlertTriangle, Boxes, Eye, EyeOff, LayoutGrid, List, PackagePlus, PackageSearch, Plus, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { ProductCard, ProductListRow } from "./product-items";
import {
  matchesQuery,
  matchesStatus,
  needsAttention,
  sortRows,
  SORTS,
  type ProductRow,
  type SortKey,
  type StatusFilter,
  type ViewMode,
} from "./products-utils";
import styles from "./products-list.module.css";

const VIEW_KEY = "gtkids-admin-products-view";
const viewListeners = new Set<() => void>();
const viewStore = {
  subscribe(fn: () => void) {
    viewListeners.add(fn);
    return () => viewListeners.delete(fn);
  },
  get: (): ViewMode => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"),
  set(v: ViewMode) {
    localStorage.setItem(VIEW_KEY, v);
    viewListeners.forEach((fn) => fn());
  },
};

export function ProductsList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = (params.get("f") as StatusFilter) ?? "all";
  const category = params.get("cat") ?? "all";
  const sort = (params.get("sort") as SortKey) ?? "default";

  const [q, setQ] = useState(params.get("q") ?? "");
  const query = useDeferredValue(q.trim());
  // จำมุมมองที่เลือกไว้ในเครื่อง (ฝั่ง server ใช้การ์ดเป็นค่าเริ่มต้น)
  const view = useSyncExternalStore(viewStore.subscribe, viewStore.get, () => "grid" as const);
  const changeView = viewStore.set;
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string>();

  const { data, mutate } = useAdmin<{ products: ProductRow[] }>("/products");
  const { data: cats } = useAdmin<{ categories: { slug: string; name: string }[] }>("/products/categories");
  const products = useMemo(() => data?.products ?? [], [data]);
  const catNames = useMemo(() => new Map(cats?.categories.map((c) => [c.slug, c.name])), [cats]);

  const counts = useMemo(() => {
    const byCat = new Map<string, number>();
    let active = 0;
    let attention = 0;
    for (const p of products) {
      if (p.active) active++;
      if (needsAttention(p)) attention++;
      byCat.set(p.category, (byCat.get(p.category) ?? 0) + 1);
    }
    return { all: products.length, active, hidden: products.length - active, attention, byCat };
  }, [products]);

  const rows = useMemo(
    () =>
      sortRows(
        products.filter((p) => matchesStatus(p, status) && (category === "all" || p.category === category) && matchesQuery(p, query)),
        sort,
      ),
    [products, status, category, query, sort],
  );

  function setParam(key: string, value: string, fallback: string) {
    const sp = new URLSearchParams(params);
    if (value === fallback) sp.delete(key);
    else sp.set(key, value);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  }

  async function toggleActive(p: ProductRow, active: boolean) {
    setError(undefined);
    setBusy((s) => new Set(s).add(p.slug));
    const patch = (on: boolean) => (d?: { products: ProductRow[] }) => d && { products: d.products.map((x) => (x.slug === p.slug ? { ...x, active: on } : x)) };
    await mutate(patch(active), { revalidate: false });
    try {
      await api(`/admin/products/${encodeURIComponent(p.slug)}/active`, { method: "PATCH", body: { active } });
    } catch (e) {
      await mutate(patch(!active), { revalidate: false });
      setError(`เปลี่ยนสถานะ “${p.name}” ไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setBusy((s) => {
        const n = new Set(s);
        n.delete(p.slug);
        return n;
      });
    }
  }

  const filtered = status !== "all" || category !== "all" || query !== "";
  const categoryList = (cats?.categories ?? []).filter((c) => counts.byCat.has(c.slug));
  const stats = [
    { key: "all" as const, label: "สินค้าทั้งหมด", value: counts.all, icon: Boxes, tone: "brand" },
    { key: "active" as const, label: "แสดงหน้าร้าน", value: counts.active, icon: Eye, tone: "green" },
    { key: "hidden" as const, label: "ซ่อนอยู่", value: counts.hidden, icon: EyeOff, tone: "gray" },
    { key: "attention" as const, label: "สต็อกต้องดูแล", value: counts.attention, icon: AlertTriangle, tone: "amber" },
  ];

  return (
    <>
      <AdminPageHeader
        title="สินค้า"
        subtitle="จัดการรายการสินค้า รูป ราคา และการแสดงบนหน้าร้าน"
        actions={
          <>
            <Button variant="soft" asChild>
              <NextLink href="/admin/stock"><Boxes size={16} /> จัดการสต็อก</NextLink>
            </Button>
            <Button asChild>
              <NextLink href="/admin/products/new"><Plus size={16} /> เพิ่มสินค้า</NextLink>
            </Button>
          </>
        }
      />

      {/* สรุป — กดเพื่อกรอง */}
      {data ? (
        <div className={styles.stats}>
          {stats.map((s) => (
            <button
              key={s.key}
              type="button"
              className={styles.stat}
              data-tone={s.tone}
              aria-pressed={status === s.key}
              onClick={() => setParam("f", status === s.key ? "all" : s.key, "all")}
            >
              <span className={styles.statIcon}><s.icon size={18} aria-hidden /></span>
              <span className={styles.statBody}>
                <span className={styles.statLabel}>{s.label}</span>
                <span className={styles.statValue}>{s.value.toLocaleString("th-TH")}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Skeleton height="74px" mb="4" />
      )}

      <div className={styles.toolbar}>
        <TextField.Root className={styles.search} placeholder="ค้นหา ชื่อ / รหัส / สี / ไซส์" value={q} onChange={(e) => setQ(e.target.value)}>
          <TextField.Slot><Search size={14} /></TextField.Slot>
          {q && (
            <TextField.Slot>
              <button type="button" className={styles.clear} onClick={() => setQ("")} aria-label="ล้างคำค้น"><X size={14} /></button>
            </TextField.Slot>
          )}
        </TextField.Root>
        <Select.Root value={sort} onValueChange={(v) => setParam("sort", v, "default")}>
          <Select.Trigger aria-label="เรียงตาม" />
          <Select.Content position="popper">
            {SORTS.map((s) => <Select.Item key={s.value} value={s.value}>{s.label}</Select.Item>)}
          </Select.Content>
        </Select.Root>
        <div className={styles.viewToggle} role="radiogroup" aria-label="มุมมอง">
          <button type="button" role="radio" aria-checked={view === "grid"} onClick={() => changeView("grid")} aria-label="มุมมองการ์ด"><LayoutGrid size={16} /></button>
          <button type="button" role="radio" aria-checked={view === "list"} onClick={() => changeView("list")} aria-label="มุมมองรายการ"><List size={16} /></button>
        </div>
      </div>

      {categoryList.length > 1 && (
        <div className={styles.chips} role="radiogroup" aria-label="หมวดหมู่">
          <button type="button" role="radio" aria-checked={category === "all"} onClick={() => setParam("cat", "all", "all")}>
            ทุกหมวด <span>{counts.all}</span>
          </button>
          {categoryList.map((c) => (
            <button key={c.slug} type="button" role="radio" aria-checked={category === c.slug} onClick={() => setParam("cat", c.slug, "all")}>
              {c.name} <span>{counts.byCat.get(c.slug)}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <Callout.Root color="red" size="1" mb="3">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {filtered && data && (
        <Text as="p" size="1" color="gray" mb="2">
          พบ {rows.length} จาก {counts.all} รายการ ·{" "}
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => {
              setQ("");
              router.replace(pathname, { scroll: false });
            }}
          >
            ล้างตัวกรอง
          </button>
        </Text>
      )}

      {!data ? (
        <div className={styles.grid}>
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height="300px" />)}
        </div>
      ) : products.length === 0 ? (
        <div className={styles.empty}>
          <PackagePlus size={36} aria-hidden />
          <Text size="3" weight="medium">ยังไม่มีสินค้า</Text>
          <Text size="2" color="gray">เพิ่มสินค้าชิ้นแรก แล้วจะขึ้นบนหน้าร้านทันที</Text>
          <Button asChild mt="2">
            <NextLink href="/admin/products/new"><Plus size={16} /> เพิ่มสินค้า</NextLink>
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className={styles.empty}>
          <PackageSearch size={36} aria-hidden />
          <Text size="3" weight="medium">ไม่พบสินค้าที่ตรงเงื่อนไข</Text>
        </div>
      ) : view === "grid" ? (
        <div className={styles.grid}>
          {rows.map((p) => (
            <ProductCard key={p.slug} p={p} categoryName={catNames.get(p.category) ?? p.category} busy={busy.has(p.slug)} onToggle={toggleActive} />
          ))}
        </div>
      ) : (
        <div className={styles.table} role="table" aria-label="รายการสินค้า">
          <div className={styles.tableHead} role="row">
            <span role="columnheader">สินค้า</span>
            <span role="columnheader">หมวด</span>
            <span role="columnheader">ราคา</span>
            <span role="columnheader">สต็อก</span>
            <span role="columnheader">หน้าร้าน</span>
          </div>
          {rows.map((p) => (
            <ProductListRow key={p.slug} p={p} categoryName={catNames.get(p.category) ?? p.category} busy={busy.has(p.slug)} onToggle={toggleActive} />
          ))}
        </div>
      )}
    </>
  );
}
