"use client";

import { Button, IconButton, TextArea, TextField } from "@radix-ui/themes";
import { ArrowDown, ArrowUp, HelpCircle, Plus, Trash2 } from "lucide-react";
import { useSettingsSection } from "../use-settings-section";
import { SectionPage, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

const MAX = 40;

export function FaqSettings() {
  const form = useSettingsSection("faq");

  return (
    <SectionPage form={form} title="คำถามที่พบบ่อย" description="แสดงในหน้า FAQ ของร้าน เรียงตามลำดับด้านล่าง">
      {({ faq }) => {
        const set = (next: typeof faq) => form.update({ faq: next });
        const move = (i: number, d: -1 | 1) => {
          const next = [...faq];
          [next[i], next[i + d]] = [next[i + d], next[i]];
          set(next);
        };
        return (
          <SettingsCard
            icon={HelpCircle}
            title={`คำถาม ${faq.length} ข้อ`}
            action={<Button size="1" variant="soft" onClick={() => set([...faq, { q: "", a: "" }])} disabled={faq.length >= MAX}><Plus size={12} /> เพิ่มคำถาม</Button>}
          >
            <div className={styles.stack}>
              {faq.length === 0 && <div className={styles.empty}>ยังไม่มีคำถาม</div>}
              {faq.map((f, i) => (
                <div key={i} className={styles.faqItem}>
                  <span className={styles.faqNo}>{i + 1}</span>
                  <div className={styles.stack} style={{ gap: 8 }}>
                    <TextField.Root placeholder="คำถาม" value={f.q} onChange={(e) => set(faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} aria-label={`คำถามข้อ ${i + 1}`} />
                    <TextArea placeholder="คำตอบ" rows={3} value={f.a} onChange={(e) => set(faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} aria-label={`คำตอบข้อ ${i + 1}`} />
                  </div>
                  <div className={styles.faqTools}>
                    <IconButton size="1" variant="ghost" color="gray" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
                    <IconButton size="1" variant="ghost" color="gray" aria-label="เลื่อนลง" disabled={i === faq.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
                    <IconButton size="1" variant="ghost" color="red" aria-label="ลบคำถาม" onClick={() => set(faq.filter((_, j) => j !== i))}><Trash2 size={14} /></IconButton>
                  </div>
                </div>
              ))}
            </div>
          </SettingsCard>
        );
      }}
    </SectionPage>
  );
}
