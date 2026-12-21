"use client";

import { Switch } from "@radix-ui/themes";
import { Landmark, QrCode } from "lucide-react";
import { FormField } from "@/components/ui/form-field";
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
                <div className={styles.grid3}>
                  <FormField label="ธนาคาร" placeholder="เช่น กสิกรไทย" value={p.bank.bankName} onChange={(e) => setBank({ bankName: e.target.value })} />
                  <FormField label="ชื่อบัญชี" value={p.bank.accountName} onChange={(e) => setBank({ accountName: e.target.value })} />
                  <FormField label="เลขบัญชี" inputMode="numeric" value={p.bank.accountNo} onChange={(e) => setBank({ accountNo: e.target.value })} />
                </div>
              )}
            </SettingsCard>

            {!p.promptpay.enabled && !p.bank.enabled && (
              <Hint>⚠️ ปิดทุกช่องทาง — ลูกค้าจะสั่งซื้อไม่ได้</Hint>
            )}
          </>
        );
      }}
    </SectionPage>
  );
}
