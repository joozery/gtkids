"use client";
/* eslint-disable @next/next/no-img-element -- รูปจาก R2/โลคอลของแอดมิน แสดงขนาดเล็ก */

import { useRef, useState } from "react";
import { Button, Callout, Dialog, Flex, IconButton, Skeleton, Text, TextField } from "@radix-ui/themes";
import { AlertTriangle, ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { uploadImage } from "@/lib/upload";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import styles from "./categories.module.css";

type Cat = { slug: string; name: string; image: string; sort: number; productCount: number };
type Draft = { slug?: string; name: string; image: string; isNew: boolean };

export function CategoriesManager() {
  const { data, mutate, isLoading } = useAdmin<{ categories: Cat[] }>("/categories");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slugInput, setSlugInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const [pageError, setPageError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);
  const list = data?.categories ?? [];

  function open(d: Draft) {
    setDraft(d);
    setSlugInput("");
    setError(undefined);
  }

  async function onFile(f?: File) {
    if (!f || !draft) return;
    setUploading(true);
    setError(undefined);
    try {
      const r = await uploadImage<{ uploadUrl: string; key: string; publicUrl: string }>(f, "/admin/products/upload-url", {}, 800);
      setDraft({ ...draft, image: r.publicUrl });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError(undefined);
    try {
      if (draft.isNew) await api("/admin/categories", { body: { name: draft.name, image: draft.image, slug: slugInput } });
      else await api(`/admin/categories/${draft.slug}`, { method: "PUT", body: { name: draft.name, image: draft.image } });
      await mutate();
      setDraft(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function move(i: number, d: -1 | 1) {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setPageError(undefined);
    await mutate({ categories: next }, { revalidate: false });
    try {
      await api("/admin/categories/order", { method: "PUT", body: { slugs: next.map((c) => c.slug) } });
    } catch (e) {
      setPageError((e as Error).message);
      await mutate();
    }
  }

  async function remove(c: Cat) {
    if (!confirm(`ลบหมวด “${c.name}” ?`)) return;
    setPageError(undefined);
    try {
      await api(`/admin/categories/${c.slug}`, { method: "DELETE" });
      await mutate();
    } catch (e) {
      setPageError((e as Error).message);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="หมวดหมู่"
        subtitle="เพิ่ม แก้ไข และจัดลำดับหมวดหมู่สินค้า — แสดงที่หน้าแรก เมนู และตัวกรองสินค้า"
        actions={<Button onClick={() => open({ name: "", image: "", isNew: true })}><Plus size={16} /> เพิ่มหมวดหมู่</Button>}
      />

      {pageError && (
        <Callout.Root color="red" mb="3">
          <Callout.Icon><AlertTriangle size={16} /></Callout.Icon>
          <Callout.Text>{pageError}</Callout.Text>
        </Callout.Root>
      )}

      <div className={styles.list}>
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} height="86px" />)}
        {list.map((c, i) => (
          <div key={c.slug} className={styles.row}>
            <div className={styles.order}>
              <IconButton size="1" variant="soft" color="gray" disabled={i === 0} onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น"><ArrowUp size={14} /></IconButton>
              <IconButton size="1" variant="soft" color="gray" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="เลื่อนลง"><ArrowDown size={14} /></IconButton>
            </div>
            <div className={styles.thumb}>
              {c.image ? <img src={c.image} alt="" /> : <ImagePlus size={20} aria-hidden />}
            </div>
            <div className={styles.meta}>
              <span className={styles.name}>{c.name}</span>
              <span className={styles.sub}>{c.slug} · {c.productCount} สินค้า</span>
            </div>
            <div className={styles.actions}>
              <Button size="2" variant="soft" color="gray" onClick={() => open({ slug: c.slug, name: c.name, image: c.image, isNew: false })}><Pencil size={14} /> แก้ไข</Button>
              <Button size="2" variant="soft" color="red" onClick={() => remove(c)}><Trash2 size={14} /> ลบ</Button>
            </div>
          </div>
        ))}
        {!isLoading && list.length === 0 && <Text color="gray">ยังไม่มีหมวดหมู่ — กด “เพิ่มหมวดหมู่”</Text>}
      </div>

      <Dialog.Root open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <Dialog.Content maxWidth="440px">
          <Dialog.Title>{draft?.isNew ? "เพิ่มหมวดหมู่" : "แก้ไขหมวดหมู่"}</Dialog.Title>
          {draft && (
            <Flex direction="column" gap="3">
              <label>
                <Text as="div" size="2" mb="1" weight="medium">ชื่อหมวดหมู่</Text>
                <TextField.Root value={draft.name} maxLength={60} placeholder="เช่น ชุดนอน" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>
              {draft.isNew && (
                <label>
                  <Text as="div" size="2" mb="1" weight="medium">รหัสหมวด (slug) — ไม่บังคับ</Text>
                  <TextField.Root value={slugInput} maxLength={40} placeholder="เช่น pajamas (เว้นว่างได้)" onChange={(e) => setSlugInput(e.target.value.toLowerCase())} />
                  <Text size="1" color="gray">a-z 0-9 และ - เท่านั้น ใช้ในลิงก์ ตั้งแล้วเปลี่ยนไม่ได้</Text>
                </label>
              )}
              <div>
                <Text as="div" size="2" mb="1" weight="medium">รูปหมวดหมู่</Text>
                <button type="button" className={styles.upload} onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {draft.image ? <img src={draft.image} alt="" /> : <span>{uploading ? "กำลังอัปโหลด…" : "เลือกรูป"}</span>}
                </button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
              </div>
              {error && <Text size="2" color="red">{error}</Text>}
              <Flex justify="end" gap="2" mt="2">
                <Dialog.Close><Button variant="soft" color="gray">ยกเลิก</Button></Dialog.Close>
                <Button onClick={save} loading={saving} disabled={!draft.name.trim() || uploading}>บันทึก</Button>
              </Flex>
            </Flex>
          )}
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}
