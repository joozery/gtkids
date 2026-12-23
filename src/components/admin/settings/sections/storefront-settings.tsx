"use client";

import { useRef, useState } from "react";
import { Button, Switch, Text, TextArea, TextField } from "@radix-ui/themes";
import { ImagePlus, Link2, Megaphone, PanelTop, Tag } from "lucide-react";
import { uploadImage } from "@/lib/upload";
import { FormField } from "@/components/ui/form-field";
import { useSettingsSection } from "../use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

const DEFAULT_IMAGE = "/images/kids-sky.webp";
const SOCIALS = [
  { id: "line", label: "LINE", handle: "@gtkids", href: "https://line.me/R/ti/p/@gtkids" },
  { id: "facebook", label: "Facebook", handle: "GT Kids", href: "https://www.facebook.com/…" },
  { id: "tiktok", label: "TikTok", handle: "@gtkids", href: "https://www.tiktok.com/@…" },
] as const;

export function StorefrontSettings() {
  const form = useSettingsSection("storefront");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();

  return (
    <SectionPage form={form} title="ปรับแต่งหน้าร้าน" description="แก้ข้อความ รูป และช่องทางติดต่อที่ลูกค้าเห็น — บันทึกแล้วหน้าร้านเปลี่ยนทันที ไม่ต้อง deploy">
      {({ storefront: sf }) => {
        const set = (patch: Partial<typeof sf>) => form.update({ storefront: { ...sf, ...patch } });
        const setHero = (patch: Partial<typeof sf.hero>) => set({ hero: { ...sf.hero, ...patch } });

        async function onFile(f?: File) {
          if (!f) return;
          setUploading(true);
          setUploadError(undefined);
          try {
            const r = await uploadImage<{ uploadUrl: string; key: string; publicUrl: string }>(f, "/admin/products/upload-url", {}, 1800);
            setHero({ image: r.publicUrl });
          } catch (e) {
            setUploadError((e as Error).message);
          } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
          }
        }

        return (
          <>
            <SettingsCard icon={PanelTop} title="แบนเนอร์หลักหน้าแรก" description="ส่วนบนสุดของหน้าแรก">
              <div className={styles.stack}>
                <FormField label="ป้ายเล็กด้านบน (เว้นว่างเพื่อซ่อน)" value={sf.hero.eyebrow} maxLength={40} onChange={(e) => setHero({ eyebrow: e.target.value })} />
                <label>
                  <Text as="div" size="2" mb="1" weight="medium">หัวข้อ (กด Enter เพื่อขึ้นบรรทัดใหม่)</Text>
                  <TextArea rows={2} value={sf.hero.title} maxLength={80} onChange={(e) => setHero({ title: e.target.value })} />
                </label>
                <FormField label="ข้อความรอง" value={sf.hero.subtitle} maxLength={160} onChange={(e) => setHero({ subtitle: e.target.value })} />
                <div className={styles.grid2}>
                  <FormField label="ข้อความบนปุ่ม (เว้นว่างเพื่อซ่อนปุ่ม)" value={sf.hero.buttonText} maxLength={40} onChange={(e) => setHero({ buttonText: e.target.value })} />
                  <FormField label="ลิงก์ของปุ่ม" placeholder="/products" value={sf.hero.buttonHref} maxLength={300} onChange={(e) => setHero({ buttonHref: e.target.value })} />
                </div>
                <div>
                  <Text as="div" size="2" mb="1" weight="medium">รูปแบนเนอร์</Text>
                  <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sf.hero.image || DEFAULT_IMAGE} alt="ตัวอย่างรูปแบนเนอร์" style={{ width: 180, height: 120, objectFit: "cover", borderRadius: 12, background: "var(--gray-3)" }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <Button size="2" variant="soft" onClick={() => fileRef.current?.click()} loading={uploading}><ImagePlus size={14} /> อัปโหลดรูปใหม่</Button>
                      {sf.hero.image && <Button size="1" variant="ghost" color="gray" onClick={() => setHero({ image: "" })}>ใช้รูปเดิมของร้าน</Button>}
                    </div>
                    <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
                  </div>
                  <Hint>แนะนำรูปแนวนอนสัดส่วน 3:2 (เช่น 1536×1024) ไฟล์ไม่เกิน 5MB</Hint>
                  {uploadError && <Text size="2" color="red">{uploadError}</Text>}
                </div>
              </div>
            </SettingsCard>

            <SettingsCard
              icon={Megaphone}
              title="แถบประกาศบนสุด"
              description="ข้อความข้างๆ “จัดส่งฟรี…” ในแถบสีด้านบนของเว็บ"
              action={<Switch checked={sf.announcement.enabled} onCheckedChange={(enabled) => set({ announcement: { ...sf.announcement, enabled } })} aria-label="เปิดแถบประกาศ" />}
            >
              {sf.announcement.enabled ? (
                <div className={styles.grid2}>
                  <FormField label="ข้อความ" value={sf.announcement.text} maxLength={120} onChange={(e) => set({ announcement: { ...sf.announcement, text: e.target.value } })} />
                  <FormField label="ลิงก์ (ไม่บังคับ)" placeholder="/products" value={sf.announcement.href} maxLength={300} onChange={(e) => set({ announcement: { ...sf.announcement, href: e.target.value } })} />
                </div>
              ) : (
                <Text size="2" color="gray">ปิดอยู่ — จะแสดงเฉพาะข้อความส่งฟรี</Text>
              )}
            </SettingsCard>

            <SettingsCard
              icon={Tag}
              title="แบนเนอร์โปรโมชัน"
              description="แถบใต้ส่วนหมวดหมู่ในหน้าแรก (ปกติแสดงข้อความส่งฟรี)"
              action={<Switch checked={sf.promo.enabled} onCheckedChange={(enabled) => set({ promo: { ...sf.promo, enabled } })} aria-label="เปิดแบนเนอร์โปรโมชัน" />}
            >
              {sf.promo.enabled ? (
                <>
                  <FormField label="ข้อความ" placeholder="เว้นว่าง = “ส่งฟรี เมื่อช้อปครบ … บาท” ตามยอดที่ตั้งไว้" value={sf.promo.text} maxLength={160} onChange={(e) => set({ promo: { ...sf.promo, text: e.target.value } })} />
                  <Hint>ยอดส่งฟรีตั้งที่ ตั้งค่า → การสั่งซื้อและจัดส่ง</Hint>
                </>
              ) : (
                <Text size="2" color="gray">ปิดอยู่ — ไม่แสดงแถบนี้ในหน้าแรก</Text>
              )}
            </SettingsCard>

            <SettingsCard icon={Link2} title="ช่องทางติดต่อ / โซเชียล" description="แสดงที่ footer แถบบนสุด หน้าติดต่อเรา เมนูมือถือ และปุ่มติดต่อลอย — ช่องที่ไม่ใส่ลิงก์จะไม่แสดงเป็นปุ่ม">
              <div className={styles.stack}>
                {SOCIALS.map((s) => {
                  const v = sf.socials[s.id];
                  const setS = (patch: Partial<typeof v>) => set({ socials: { ...sf.socials, [s.id]: { ...v, ...patch } } });
                  return (
                    <div key={s.id} className={styles.grid2}>
                      <label>
                        <Text as="div" size="2" mb="1" weight="medium">{s.label} — ชื่อที่แสดง</Text>
                        <TextField.Root placeholder={s.handle} value={v.handle} maxLength={60} onChange={(e) => setS({ handle: e.target.value })} />
                      </label>
                      <label>
                        <Text as="div" size="2" mb="1" weight="medium">{s.label} — ลิงก์</Text>
                        <TextField.Root placeholder={s.href} value={v.href} maxLength={300} onChange={(e) => setS({ href: e.target.value })} />
                      </label>
                    </div>
                  );
                })}
              </div>
            </SettingsCard>
          </>
        );
      }}
    </SectionPage>
  );
}
