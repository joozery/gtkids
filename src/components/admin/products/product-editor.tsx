"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Checkbox,
  Flex,
  Grid,
  Heading,
  IconButton,
  Select,
  Switch,
  Table,
  Text,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, ArrowLeft, ArrowRight, ImagePlus, Plus, QrCode, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { uploadImage } from "@/lib/upload";
import { FormField, FormTextArea } from "@/components/ui/form-field";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import styles from "./products.module.css";

type Variant = {
  key: string;
  /** มีอยู่ในฐานข้อมูลแล้ว — ห้ามลบ/แก้ SKU */
  persisted?: boolean;
  sku?: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  compareAt?: number;
  stock: number;
  lowStock?: number;
  active: boolean;
};

type Product = {
  slug: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  badge?: "ขายดี" | "แนะนำ" | "ใหม่";
  bestSeller: boolean;
  active: boolean;
  variants: Variant[];
};

let seq = 0;
const k = () => `v${++seq}`;

const blank: Product = {
  slug: "",
  name: "",
  description: "",
  category: "",
  images: [],
  bestSeller: false,
  active: true,
  variants: [{ key: k(), color: "", size: "", price: 0, stock: 0, active: true }],
};

const SIZE_GROUPS = [
  { label: "ไซส์เด็ก (ซม.)", sizes: ["80", "90", "100", "110", "120", "130", "140", "150"] },
  { label: "ไซส์มาตรฐาน", sizes: ["S", "M", "L", "XL", "2XL", "3XL"] },
];
const SIZES = SIZE_GROUPS.flatMap((g) => g.sizes);

export function ProductEditor({ slug }: { slug?: string }) {
  const router = useRouter();
  const isNew = !slug;
  const { data } = useAdmin<{ product: Omit<Product, "variants"> & { variants: Omit<Variant, "key">[] } }>(slug ? `/products/${slug}` : null);
  const { data: cats } = useAdmin<{ categories: { slug: string; name: string }[] }>("/products/categories");
  const [p, setP] = useState<Product | null>(isNew ? blank : null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // ตัวช่วยสร้างตัวเลือกหลายไซส์ทีเดียว
  const [bulk, setBulk] = useState({ color: "", pattern: "", sizes: [] as string[], price: 0, stock: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load server data into the editable form once
    if (data && !p) setP({ ...data.product, variants: data.product.variants.map((v) => ({ ...v, key: k(), persisted: true })) });
  }, [data, p]);

  if (!p) return <Text color="gray">กำลังโหลด…</Text>;

  const set = <K extends keyof Product>(key: K, v: Product[K]) => {
    setSaved(false);
    setP((x) => (x ? { ...x, [key]: v } : x));
  };
  const setVariant = (i: number, patch: Partial<Variant>) =>
    set("variants", p.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const num = (s: string) => (s === "" ? 0 : Math.max(0, Math.round(Number(s)) || 0));

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError(undefined);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files).slice(0, 10 - p!.images.length)) {
        const r = await uploadImage<{ uploadUrl: string; key: string; publicUrl: string }>(f, "/admin/products/upload-url");
        urls.push(r.publicUrl);
      }
      set("images", [...p!.images, ...urls]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function moveImage(i: number, d: -1 | 1) {
    const imgs = [...p!.images];
    [imgs[i], imgs[i + d]] = [imgs[i + d], imgs[i]];
    set("images", imgs);
  }

  function addBulk() {
    if (!bulk.color || bulk.sizes.length === 0) return;
    const add = [...bulk.sizes].sort((a, b) => SIZES.indexOf(a) - SIZES.indexOf(b)).map((size) => ({
      key: k(),
      color: bulk.color,
      pattern: bulk.pattern || undefined,
      size,
      price: bulk.price,
      stock: bulk.stock,
      active: true,
    }));
    set("variants", [...p!.variants.filter((v) => v.color || v.size), ...add]);
    setBulk({ ...bulk, sizes: [] });
  }

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      const body = {
        ...p,
        badge: p!.badge || undefined,
        variants: p!.variants.map((v) => ({
          sku: v.sku || undefined,
          color: v.color,
          size: v.size,
          price: v.price,
          stock: v.stock,
          lowStock: v.lowStock,
          active: v.active,
          pattern: v.pattern || undefined,
          compareAt: v.compareAt || undefined,
        })),
      };
      const res = await api<{ product: Product & { variants: Omit<Variant, "key">[] } }>(
        isNew ? "/admin/products" : `/admin/products/${slug}`,
        { method: isNew ? "POST" : "PUT", body },
      );
      if (isNew) {
        router.replace(`/admin/products/${res.product.slug}`);
        return;
      }
      setP({ ...res.product, variants: res.product.variants.map((v) => ({ ...v, key: k(), persisted: true })) });
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const skus = p.variants.map((v) => v.sku).filter(Boolean) as string[];

  return (
    <>
      <AdminPageHeader
        title={isNew ? "เพิ่มสินค้า" : p.name || "แก้ไขสินค้า"}
        subtitle={isNew ? undefined : `/${p.slug}`}
        actions={
          <>
            <Button variant="ghost" asChild><NextLink href="/admin/products">ยกเลิก</NextLink></Button>
            {!isNew && skus.length > 0 && (
              <Button variant="soft" asChild>
                <a href={`/admin/print/labels?skus=${encodeURIComponent(skus.join(","))}`} target="_blank" rel="noopener noreferrer">
                  <QrCode size={16} /> พิมพ์ป้าย QR
                </a>
              </Button>
            )}
            {!isNew && (
              <Button variant="soft" asChild>
                <a href={`/products/${p.slug}`} target="_blank" rel="noopener noreferrer">ดูหน้าร้าน</a>
              </Button>
            )}
            <Button loading={saving} onClick={save}>บันทึก</Button>
          </>
        }
      />

      {error && (
        <Callout.Root color="red" mb="3">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}
      {saved && (
        <Callout.Root color="green" mb="3">
          <Callout.Text>บันทึกแล้ว — หน้าร้านอัปเดตทันที</Callout.Text>
        </Callout.Root>
      )}

      <Flex direction="column" gap="4">
        <Grid columns={{ initial: "1", md: "3fr 2fr" }} gap="4">
          <Card size="2">
            <Flex direction="column" gap="3">
              <FormField label="ชื่อสินค้า" value={p.name} onChange={(e) => set("name", e.target.value)} />
              <FormField
                label="รหัสสินค้าในลิงก์ (a-z 0-9 -)"
                value={p.slug}
                disabled={!isNew}
                placeholder="เช่น cartoon-tee"
                onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
              />
              <FormTextArea label="รายละเอียดสินค้า" rows={5} value={p.description} onChange={(e) => set("description", e.target.value)} />
              <Grid columns="2" gap="3">
                <label>
                  <Text as="div" size="2" mb="1" weight="medium">หมวดหมู่</Text>
                  <Select.Root value={p.category || undefined} onValueChange={(v) => set("category", v)}>
                    <Select.Trigger placeholder="เลือกหมวด" style={{ width: "100%" }} />
                    <Select.Content>
                      {cats?.categories.map((c) => <Select.Item key={c.slug} value={c.slug}>{c.name}</Select.Item>)}
                    </Select.Content>
                  </Select.Root>
                </label>
                <label>
                  <Text as="div" size="2" mb="1" weight="medium">ป้าย</Text>
                  <Select.Root value={p.badge ?? "none"} onValueChange={(v) => set("badge", v === "none" ? undefined : (v as Product["badge"]))}>
                    <Select.Trigger style={{ width: "100%" }} />
                    <Select.Content>
                      <Select.Item value="none">ไม่มี</Select.Item>
                      <Select.Item value="ใหม่">ใหม่</Select.Item>
                      <Select.Item value="ขายดี">ขายดี</Select.Item>
                      <Select.Item value="แนะนำ">แนะนำ</Select.Item>
                    </Select.Content>
                  </Select.Root>
                </label>
              </Grid>
              <Flex gap="5" wrap="wrap">
                <Text as="label" size="2"><Flex gap="2" align="center"><Switch checked={p.active} onCheckedChange={(v) => set("active", v)} /> แสดงบนหน้าร้าน</Flex></Text>
                <Text as="label" size="2"><Flex gap="2" align="center"><Switch checked={p.bestSeller} onCheckedChange={(v) => set("bestSeller", v)} /> แสดงใน &ldquo;สินค้าขายดี&rdquo;</Flex></Text>
              </Flex>
            </Flex>
          </Card>

          <Card size="2">
            <Flex justify="between" align="center" mb="3">
              <Heading as="h2" size="3">รูปสินค้า</Heading>
              <Text size="1" color="gray">{p.images.length}/10 · รูปแรกคือรูปหลัก</Text>
            </Flex>
            <div className={styles.images}>
              {p.images.map((src, i) => (
                <div key={src} className={styles.imageItem}>
                  <Image src={src} alt="" fill sizes="120px" />
                  <Flex className={styles.imageActions} gap="1">
                    <IconButton size="1" variant="solid" color="gray" disabled={i === 0} onClick={() => moveImage(i, -1)} aria-label="เลื่อนซ้าย"><ArrowLeft size={12} /></IconButton>
                    <IconButton size="1" variant="solid" color="gray" disabled={i === p.images.length - 1} onClick={() => moveImage(i, 1)} aria-label="เลื่อนขวา"><ArrowRight size={12} /></IconButton>
                    <IconButton size="1" variant="solid" color="red" onClick={() => set("images", p.images.filter((_, j) => j !== i))} aria-label="ลบรูป"><X size={12} /></IconButton>
                  </Flex>
                </div>
              ))}
              {p.images.length < 10 && (
                <button type="button" className={styles.addImage} onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <ImagePlus size={22} />
                  <span>{uploading ? "กำลังอัปโหลด…" : "เพิ่มรูป"}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          </Card>
        </Grid>

        <Card size="2">
          <Heading as="h2" size="3" mb="1">ตัวเลือกสินค้า (สี / ลาย / ไซส์) · ราคา · สต็อก</Heading>
          <Text as="p" size="1" color="gray" mb="3">
            แต่ละแถวคือ 1 SKU มีสต็อกของตัวเอง เว้นช่อง SKU ว่างไว้ ระบบจะสร้างให้ · แถวที่ปิดจะไม่แสดงบนหน้าร้าน
          </Text>

          <Box className={styles.bulk} mb="3">
            <Text size="2" weight="medium">เพิ่มหลายไซส์ทีเดียว</Text>
            <Flex gap="2" wrap="wrap" align="end" mt="2">
              <TextField.Root size="1" placeholder="สี" value={bulk.color} onChange={(e) => setBulk({ ...bulk, color: e.target.value })} />
              <TextField.Root size="1" placeholder="ลาย (ถ้ามี)" value={bulk.pattern} onChange={(e) => setBulk({ ...bulk, pattern: e.target.value })} />
              <TextField.Root size="1" type="number" placeholder="ราคา" style={{ width: 80 }} value={bulk.price || ""} onChange={(e) => setBulk({ ...bulk, price: num(e.target.value) })} />
              <TextField.Root size="1" type="number" placeholder="สต็อก" style={{ width: 70 }} value={bulk.stock || ""} onChange={(e) => setBulk({ ...bulk, stock: num(e.target.value) })} />
            </Flex>
            <Flex gap="3" wrap="wrap" mt="2" align="center">
              {SIZE_GROUPS.map((g) => (
                <Flex key={g.label} gap="3" wrap="wrap" align="center">
                  <Text size="1" color="gray">{g.label}</Text>
              {g.sizes.map((s) => (
                <Text as="label" size="1" key={s}>
                  <Flex gap="1" align="center">
                    <Checkbox
                      size="1"
                      checked={bulk.sizes.includes(s)}
                      onCheckedChange={(c) => setBulk({ ...bulk, sizes: c ? [...bulk.sizes, s] : bulk.sizes.filter((x) => x !== s) })}
                    />
                    {s}
                  </Flex>
                </Text>
              ))}
                </Flex>
              ))}
              <Button size="1" variant="soft" onClick={addBulk} disabled={!bulk.color || bulk.sizes.length === 0}>
                <Plus size={12} /> เพิ่ม {bulk.sizes.length || ""} แถว
              </Button>
            </Flex>
          </Box>

          <Box style={{ overflowX: "auto" }}>
            <Table.Root size="1" className={styles.variants}>
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeaderCell>สี</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>ลาย</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>ไซส์</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>ราคา</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>ราคาก่อนลด</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>สต็อก</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>เตือนเมื่อเหลือ</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>SKU</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell>เปิด</Table.ColumnHeaderCell>
                  <Table.ColumnHeaderCell />
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {p.variants.map((v, i) => {
                  const low = v.active && v.stock <= (v.lowStock ?? 5);
                  return (
                    <Table.Row key={v.key} align="center" style={{ opacity: v.active ? 1 : 0.55 }}>
                      <Table.Cell><TextField.Root size="1" value={v.color} onChange={(e) => setVariant(i, { color: e.target.value })} style={{ width: 90 }} /></Table.Cell>
                      <Table.Cell><TextField.Root size="1" value={v.pattern ?? ""} onChange={(e) => setVariant(i, { pattern: e.target.value })} style={{ width: 90 }} /></Table.Cell>
                      <Table.Cell><TextField.Root size="1" value={v.size} onChange={(e) => setVariant(i, { size: e.target.value })} style={{ width: 60 }} /></Table.Cell>
                      <Table.Cell><TextField.Root size="1" type="number" min={0} value={v.price || ""} onChange={(e) => setVariant(i, { price: num(e.target.value) })} style={{ width: 80 }} /></Table.Cell>
                      <Table.Cell><TextField.Root size="1" type="number" min={0} value={v.compareAt || ""} onChange={(e) => setVariant(i, { compareAt: num(e.target.value) || undefined })} style={{ width: 80 }} /></Table.Cell>
                      <Table.Cell>
                        <Flex align="center" gap="1">
                          <TextField.Root size="1" type="number" min={0} value={String(v.stock)} onChange={(e) => setVariant(i, { stock: num(e.target.value) })} style={{ width: 70 }} color={low ? "red" : undefined} />
                          {low && <Badge color="red" size="1">ใกล้หมด</Badge>}
                        </Flex>
                      </Table.Cell>
                      <Table.Cell><TextField.Root size="1" type="number" min={0} placeholder="ค่าเริ่มต้น" value={v.lowStock ?? ""} onChange={(e) => setVariant(i, { lowStock: e.target.value === "" ? undefined : num(e.target.value) })} style={{ width: 80 }} /></Table.Cell>
                      <Table.Cell><TextField.Root size="1" placeholder="อัตโนมัติ" value={v.sku ?? ""} disabled={v.persisted} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} style={{ width: 150 }} /></Table.Cell>
                      <Table.Cell><Switch size="1" checked={v.active} onCheckedChange={(c) => setVariant(i, { active: c })} /></Table.Cell>
                      <Table.Cell>
                        {!v.persisted && (
                          <IconButton size="1" variant="ghost" color="red" onClick={() => set("variants", p.variants.filter((_, j) => j !== i))} aria-label="ลบแถว">
                            <Trash2 size={14} />
                          </IconButton>
                        )}
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Root>
          </Box>
          <Button
            mt="3"
            size="1"
            variant="soft"
            onClick={() => {
              const last = p.variants.at(-1);
              set("variants", [...p.variants, { key: k(), color: last?.color ?? "", pattern: last?.pattern, size: "", price: last?.price ?? 0, stock: 0, active: true }]);
            }}
          >
            <Plus size={12} /> เพิ่มแถว
          </Button>
          <Text as="p" size="1" color="gray" mt="2">
            SKU ที่บันทึกแล้วลบไม่ได้ (เพื่อเก็บประวัติออเดอร์) — ปิดสวิตช์ &ldquo;เปิด&rdquo; แทน · แก้สต็อกที่นี่จะบันทึกเป็นการปรับสต็อกในประวัติ
          </Text>
        </Card>
      </Flex>
    </>
  );
}
