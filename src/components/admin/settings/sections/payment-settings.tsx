"use client";

import { Button, Flex, SegmentedControl, Select, Switch, Text, TextField } from "@radix-ui/themes";
import { Banknote, Landmark, QrCode } from "lucide-react";
import { FormField } from "@/components/ui/form-field";
import { BankLogo } from "@/components/common/bank-logo";
import { BANKS, findBank } from "@/lib/banks";
import { codFeeBadge, codFeeFor } from "@/lib/cod";
import { useSettingsSection } from "../use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

export function PaymentSettings() {
  const form = useSettingsSection("payment");

  return (
    <SectionPage form={form} title="การชำระเงิน" description="ช่องทางที่ลูกค้าเลือกได้ในหน้าสั่งซื้อ — ลูกค้าแนบสลิปแล้วรอร้านตรวจสอบ">
      {({ payment: p }) => {
        const setPp = (patch: Partial<typeof p.promptpay>) => form.update({ payment: { ...p, promptpay: { ...p.promptpay, ...patch } } });
        const setBank = (patch: Partial<typeof p.bank>) => form.update({ payment: { ...p, bank: { ...p.bank, ...patch } } });
        const setCod = (patch: Partial<typeof p.cod>) => form.update({ payment: { ...p, cod: { ...p.cod, ...patch } } });
        return (
          <>
            <SettingsCard
              icon={QrCode}
              title="พร้อมเพย์"
              description="สร้าง QR พร้อมยอดเงินให้ลูกค้าสแกนอัตโนมัติ"
              action={<Switch checked={p.promptpay.enabled} onCheckedChange={(enabled) => setPp({ enabled })} aria-label="เปิดพร้อมเพย์" />}
            >
              {p.promptpay.enabled && (
                <>
                  <div className={styles.grid2}>
                    <FormField label="เบอร์มือถือ / เลขบัตรประชาชน" inputMode="numeric" placeholder="08x-xxx-xxxx" value={p.promptpay.id} onChange={(e) => setPp({ id: e.target.value })} />
                    <FormField label="ชื่อบัญชี (แสดงใต้ QR)" value={p.promptpay.name} onChange={(e) => setPp({ name: e.target.value })} />
                  </div>
                  <Hint>ตรวจให้ตรงกับบัญชีที่ผูกพร้อมเพย์ — ลูกค้าจะเห็นชื่อนี้ก่อนโอน</Hint>
                </>
              )}
            </SettingsCard>

            <SettingsCard
              icon={Landmark}
              title="โอนเข้าบัญชีธนาคาร"
              description="แสดงเลขบัญชีให้ลูกค้าโอนเอง"
              action={<Switch checked={p.bank.enabled} onCheckedChange={(enabled) => setBank({ enabled })} aria-label="เปิดโอนผ่านธนาคาร" />}
            >
              {p.bank.enabled && (
                <>
                {findBank(p.bank.bankName) && (
                  <Flex align="center" gap="3" mb="3">
                    <BankLogo name={p.bank.bankName} size={44} />
                    <Text size="2" color="gray">ลูกค้าจะเห็นโลโก้นี้ในหน้าชำระเงิน</Text>
                  </Flex>
                )}
                <div className={styles.grid3}>
                  <div>
                    <Text as="label" size="2" weight="medium" style={{ display: "block", marginBottom: 6 }}>ธนาคาร</Text>
                    <Select.Root value={p.bank.bankName ? findBank(p.bank.bankName)?.name ?? p.bank.bankName : ""} onValueChange={(bankName) => setBank({ bankName })}>
                      <Select.Trigger placeholder="เลือกธนาคาร" style={{ width: "100%" }} />
                      <Select.Content position="popper">
                        {p.bank.bankName && !findBank(p.bank.bankName) && <Select.Item value={p.bank.bankName}>{p.bank.bankName}</Select.Item>}
                        {BANKS.map((b) => (
                          <Select.Item key={b.key} value={b.name}>
                            <Flex align="center" gap="2"><BankLogo name={b.name} size={20} />{b.name}</Flex>
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select.Root>
                  </div>
                  <FormField label="ชื่อบัญชี" value={p.bank.accountName} onChange={(e) => setBank({ accountName: e.target.value })} />
                  <FormField label="เลขบัญชี" inputMode="numeric" value={p.bank.accountNo} onChange={(e) => setBank({ accountNo: e.target.value })} />
                </div>
                </>
              )}
            </SettingsCard>

            <SettingsCard
              icon={Banknote}
              title="เก็บเงินปลายทาง (COD)"
              description="ลูกค้าจ่ายเงินสดกับพนักงานขนส่งตอนรับของ — ออเดอร์ยืนยันทันที ไม่ต้องแนบสลิป"
              action={<Switch checked={p.cod.enabled} onCheckedChange={(enabled) => setCod({ enabled })} aria-label="เปิดเก็บเงินปลายทาง" />}
            >
              {p.cod.enabled ? (
                <>
                  <div className={styles.grid2}>
                    <div>
                      <Text as="div" size="2" mb="1" weight="medium">{p.cod.tiers.length ? "อัตราหลัก (ยอดต่ำกว่าช่วงแรก)" : "ค่าธรรมเนียม COD"}</Text>
                      <RateInput
                        mode={p.cod.feeMode}
                        percent={p.cod.feePercent}
                        fixed={p.cod.feeFixed}
                        label="ค่าธรรมเนียม COD"
                        onChange={(r) => setCod({ feeMode: r.mode, feePercent: r.percent, feeFixed: r.fixed })}
                      />
                    </div>
                    <FormField label="ข้อความอธิบายที่ลูกค้าเห็น" placeholder="เช่น ชำระเงินสดกับพนักงานขนส่ง" maxLength={200} value={p.cod.note} onChange={(e) => setCod({ note: e.target.value })} />
                  </div>
                  <Text as="div" size="2" mt="4" mb="1" weight="medium">อัตราตามช่วงยอด (ไม่บังคับ)</Text>
                  <Text as="div" size="1" color="gray" mb="2">เพิ่มช่วงเพื่อให้ยอดที่สูงขึ้นคิดอัตราต่างจากอัตราหลัก เช่น ตั้งแต่ ฿1,000 ขึ้นไป = 5%</Text>
                  {p.cod.tiers.map((t, i) => {
                    const setTier = (patch: Partial<typeof t>) => setCod({ tiers: p.cod.tiers.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                    return (
                      <Flex key={i} align="center" gap="2" wrap="wrap" mb="2">
                        <Text size="2">ยอดตั้งแต่</Text>
                        <TextField.Root
                          style={{ width: 120 }} type="number" inputMode="numeric" min={1} step="1" aria-label={`ยอดเริ่มต้นช่วงที่ ${i + 1}`}
                          value={t.from ? String(t.from) : ""}
                          onChange={(e) => setTier({ from: e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value))) })}
                        >
                          <TextField.Slot side="right">฿</TextField.Slot>
                        </TextField.Root>
                        <Text size="2">ขึ้นไป</Text>
                        <SegmentedControl.Root size="1" value={t.mode} onValueChange={(v) => setTier({ mode: v as "percent" | "fixed" })}>
                          <SegmentedControl.Item value="percent">%</SegmentedControl.Item>
                          <SegmentedControl.Item value="fixed">บาท</SegmentedControl.Item>
                        </SegmentedControl.Root>
                        {t.mode === "percent" ? (
                          <TextField.Root
                            style={{ width: 90 }} type="number" inputMode="decimal" min={0} max={50} step="0.5" aria-label={`เปอร์เซ็นต์ช่วงที่ ${i + 1}`}
                            value={String(t.percent)}
                            onChange={(e) => setTier({ percent: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) })}
                          >
                            <TextField.Slot side="right">%</TextField.Slot>
                          </TextField.Root>
                        ) : (
                          <TextField.Root
                            style={{ width: 100 }} type="number" inputMode="numeric" min={0} max={10000} step="1" aria-label={`ค่าธรรมเนียมบาทช่วงที่ ${i + 1}`}
                            value={String(t.fixed)}
                            onChange={(e) => setTier({ fixed: e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value))) })}
                          >
                            <TextField.Slot side="right">บาท</TextField.Slot>
                          </TextField.Root>
                        )}
                        <Button type="button" size="1" variant="soft" color="red" onClick={() => setCod({ tiers: p.cod.tiers.filter((_, j) => j !== i) })}>ลบ</Button>
                      </Flex>
                    );
                  })}
                  {p.cod.tiers.length < 10 && (
                    <Button
                      type="button" size="1" variant="soft"
                      onClick={() => {
                        const last = Math.max(0, ...p.cod.tiers.map((t) => t.from));
                        setCod({ tiers: [...p.cod.tiers, { from: last ? last + 1000 : 1000, mode: "percent", percent: p.cod.feePercent, fixed: p.cod.feeFixed }] });
                      }}
                    >
                      + เพิ่มช่วงยอด
                    </Button>
                  )}
                  <Hint>
                    {p.cod.tiers.length ? "เกณฑ์วัดจาก (ค่าสินค้า + ค่าส่ง) · แบบ % ปัดขึ้นเป็นบาทเต็ม" : p.cod.feeMode === "percent" ? "คิดจาก (ค่าสินค้า + ค่าส่ง) ปัดขึ้นเป็นบาทเต็ม" : "คิดคงที่ต่อ 1 ออเดอร์ ไม่ว่ายอดเท่าไร"} ลูกค้าจะเห็น “COD {codFeeBadge(p.cod)}” ตอนเลือกวิธีชำระเงิน
                    {[550, ...p.cod.tiers.filter((t) => t.from > 0).map((t) => t.from)].map((b) => (
                      <span key={b}> · ตัวอย่าง: ยอด ฿{b} → ค่าธรรมเนียม ฿{codFeeFor(b, p.cod)} → เก็บปลายทาง ฿{b + codFeeFor(b, p.cod)}</span>
                    ))}
                  </Hint>
                </>
              ) : (
                <Text size="2" color="gray">ปิดอยู่ — ลูกค้าไม่เห็นตัวเลือกเก็บเงินปลายทาง</Text>
              )}
            </SettingsCard>

            {!p.promptpay.enabled && !p.bank.enabled && !p.cod.enabled && (
              <Hint>⚠️ ปิดทุกช่องทาง — ลูกค้าจะสั่งซื้อไม่ได้</Hint>
            )}
          </>
        );
      }}
    </SectionPage>
  );
}

function RateInput({ mode, percent, fixed, label, onChange }: {
  mode: "percent" | "fixed"; percent: number; fixed: number; label: string;
  onChange: (r: { mode: "percent" | "fixed"; percent: number; fixed: number }) => void;
}) {
  return (
    <>
      <SegmentedControl.Root size="2" value={mode} onValueChange={(v) => onChange({ mode: v as "percent" | "fixed", percent, fixed })} style={{ width: "100%", marginBottom: 8 }}>
        <SegmentedControl.Item value="percent">เป็น % ของยอด</SegmentedControl.Item>
        <SegmentedControl.Item value="fixed">เป็นจำนวนเงิน (บาท)</SegmentedControl.Item>
      </SegmentedControl.Root>
      {mode === "percent" ? (
        <TextField.Root
          type="number" inputMode="decimal" min={0} max={50} step="0.5"
          aria-label={`${label} เป็นเปอร์เซ็นต์`}
          value={String(percent)}
          onChange={(e) => onChange({ mode, fixed, percent: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) })}
        >
          <TextField.Slot side="right">%</TextField.Slot>
        </TextField.Root>
      ) : (
        <TextField.Root
          type="number" inputMode="numeric" min={0} max={10000} step="1"
          aria-label={`${label} เป็นบาท`}
          value={String(fixed)}
          onChange={(e) => onChange({ mode, percent, fixed: e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value))) })}
        >
          <TextField.Slot side="right">บาท</TextField.Slot>
        </TextField.Root>
      )}
    </>
  );
}
