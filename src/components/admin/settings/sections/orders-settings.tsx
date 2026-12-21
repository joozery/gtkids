"use client";

import { Text } from "@radix-ui/themes";
import { Clock, PackageCheck, Truck } from "lucide-react";
import { FormField, FormTextArea } from "@/components/ui/form-field";
import { formatPrice } from "@/lib/format";
import { useSettingsSection } from "../use-settings-section";
import { Hint, SectionPage, SettingsCard, toInt } from "../settings-ui";
import styles from "../settings.module.css";

export function OrdersSettings() {
  const form = useSettingsSection("orders");

  return (
    <SectionPage form={form} title="การสั่งซื้อและจัดส่ง" description="ค่าจัดส่ง เวลาชำระเงิน และข้อมูลผู้ส่งบนใบปะหน้า">
      {(v) => (
        <>
          <SettingsCard icon={Truck} title="ค่าจัดส่ง">
            <div className={styles.grid2}>
              <FormField label="ค่าจัดส่งต่อออเดอร์ (บาท)" type="number" inputMode="numeric" min={0} value={String(v.shippingFee)} onChange={(e) => form.update({ shippingFee: toInt(e.target.value) })} />
              <FormField label="ส่งฟรีเมื่อซื้อครบ (บาท)" type="number" inputMode="numeric" min={0} value={String(v.freeShippingMin)} onChange={(e) => form.update({ freeShippingMin: toInt(e.target.value) })} />
            </div>
            <Hint>
              ลูกค้าจะเห็น:{" "}
              <Text weight="medium" color="gray" highContrast>
                {v.shippingFee === 0
                  ? "ส่งฟรีทุกออเดอร์"
                  : v.freeShippingMin > 0
                    ? `ค่าส่ง ${formatPrice(v.shippingFee)} · ซื้อครบ ${formatPrice(v.freeShippingMin)} ส่งฟรี`
                    : `ค่าส่ง ${formatPrice(v.shippingFee)} ทุกออเดอร์`}
              </Text>
              {v.shippingFee > 0 && v.freeShippingMin === 0 && " (ใส่ 0 = ไม่มีส่งฟรี)"}
            </Hint>
          </SettingsCard>

          <SettingsCard icon={Clock} title="การชำระเงินและสต็อก">
            <div className={styles.grid2}>
              <div>
                <FormField label="เวลาให้ชำระเงิน (นาที)" type="number" inputMode="numeric" min={5} value={String(v.paymentTimeoutMin)} onChange={(e) => form.update({ paymentTimeoutMin: toInt(e.target.value) })} />
                <Hint>ไม่ชำระภายในเวลา = ยกเลิกออเดอร์และคืนสต็อกอัตโนมัติ{v.paymentTimeoutMin >= 60 ? ` (≈ ${(v.paymentTimeoutMin / 60).toFixed(v.paymentTimeoutMin % 60 ? 1 : 0)} ชม.)` : ""}</Hint>
              </div>
              <div>
                <FormField label="เตือนสต็อกใกล้หมดเมื่อเหลือ (ชิ้น)" type="number" inputMode="numeric" min={0} value={String(v.lowStockDefault)} onChange={(e) => form.update({ lowStockDefault: toInt(e.target.value) })} />
                <Hint>ค่าเริ่มต้นของสินค้าใหม่ — ปรับรายสินค้าได้ในหน้าสต็อก</Hint>
              </div>
            </div>
          </SettingsCard>

          <SettingsCard icon={PackageCheck} title="ข้อมูลผู้ส่ง" description="พิมพ์บนใบปะหน้าพัสดุ">
            <div className={styles.stack}>
              <div className={styles.grid2}>
                <FormField label="ชื่อร้าน / ผู้ส่ง" value={v.sender.name} onChange={(e) => form.update({ sender: { ...v.sender, name: e.target.value } })} />
                <FormField label="เบอร์โทร" type="tel" value={v.sender.phone} onChange={(e) => form.update({ sender: { ...v.sender, phone: e.target.value } })} />
              </div>
              <FormTextArea label="ที่อยู่ผู้ส่ง" rows={3} value={v.sender.address} onChange={(e) => form.update({ sender: { ...v.sender, address: e.target.value } })} />
            </div>
          </SettingsCard>
        </>
      )}
    </SectionPage>
  );
}
