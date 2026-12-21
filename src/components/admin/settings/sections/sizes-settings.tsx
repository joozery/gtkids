"use client";

import { Button, Flex, IconButton, TextField } from "@radix-ui/themes";
import { Plus, Ruler, Trash2 } from "lucide-react";
import { useSettingsSection } from "../use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

const MAX_COLS = 8;
const MAX_ROWS = 30;

export function SizesSettings() {
  const form = useSettingsSection("sizes");

  return (
    <SectionPage form={form} title="ตารางไซส์" description="แสดงในหน้าสินค้าและหน้าคู่มือเลือกไซส์">
      {({ sizeChart: sc }) => {
        const set = (patch: Partial<typeof sc>) => form.update({ sizeChart: { ...sc, ...patch } });
        const addCol = () => set({ columns: [...sc.columns, ""], rows: sc.rows.map((r) => [...r, ""]) });
        const addRow = () => set({ rows: [...sc.rows, sc.columns.map(() => "")] });
        const delCol = (i: number) => set({ columns: sc.columns.filter((_, j) => j !== i), rows: sc.rows.map((r) => r.filter((_, j) => j !== i)) });
        const delRow = (i: number) => set({ rows: sc.rows.filter((_, j) => j !== i) });
        const setCol = (i: number, v: string) => set({ columns: sc.columns.map((x, j) => (j === i ? v : x)) });
        const setCell = (ri: number, ci: number, v: string) => set({ rows: sc.rows.map((r, j) => (j === ri ? r.map((x, k) => (k === ci ? v : x)) : r)) });

        return (
          <SettingsCard
            icon={Ruler}
            title="ตารางเทียบไซส์"
            description={`${sc.columns.length} คอลัมน์ · ${sc.rows.length} แถว`}
            action={
              <Flex gap="2">
                <Button size="1" variant="soft" onClick={addCol} disabled={sc.columns.length >= MAX_COLS}><Plus size={12} /> คอลัมน์</Button>
                <Button size="1" variant="soft" onClick={addRow} disabled={sc.rows.length >= MAX_ROWS}><Plus size={12} /> แถว</Button>
              </Flex>
            }
          >
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {sc.columns.map((c, i) => (
                      <th key={i}>
                        <Flex gap="1" align="center">
                          <TextField.Root size="2" value={c} placeholder="หัวคอลัมน์" style={{ flex: 1, fontWeight: 600 }} onChange={(e) => setCol(i, e.target.value)} />
                          {sc.columns.length > 1 && (
                            <IconButton size="1" variant="ghost" color="red" aria-label={`ลบคอลัมน์ ${c}`} onClick={() => delCol(i)}><Trash2 size={13} /></IconButton>
                          )}
                        </Flex>
                      </th>
                    ))}
                    <th className={styles.rowAction} aria-label="จัดการแถว" />
                  </tr>
                </thead>
                <tbody>
                  {sc.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) => (
                        <td key={ci}>
                          <TextField.Root size="2" value={cell} onChange={(e) => setCell(ri, ci, e.target.value)} aria-label={`${sc.columns[ci]} แถว ${ri + 1}`} />
                        </td>
                      ))}
                      <td className={styles.rowAction}>
                        <IconButton size="1" variant="ghost" color="red" aria-label={`ลบแถว ${ri + 1}`} onClick={() => delRow(ri)}><Trash2 size={13} /></IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!sc.rows.length && <Hint>ยังไม่มีแถว — กด “+ แถว” เพื่อเพิ่มไซส์</Hint>}
            <TextField.Root mt="4" placeholder="หมายเหตุใต้ตาราง เช่น วิธีวัด / คำแนะนำการเลือกไซส์" value={sc.note ?? ""} onChange={(e) => set({ note: e.target.value })} />
          </SettingsCard>
        );
      }}
    </SectionPage>
  );
}
