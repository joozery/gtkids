"use client";

import { Button, Switch, Text, TextField } from "@radix-ui/themes";
import { CalendarClock, MessageSquareOff } from "lucide-react";
import { FormTextArea } from "@/components/ui/form-field";
import { useSettingsSection } from "../use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings-ui";
import styles from "../settings.module.css";

const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

export function StoreSettings() {
  const form = useSettingsSection("store");
  const status = form.settings?.status;

  return (
    <SectionPage form={form} title="เปิด–ปิดร้าน" description="กำหนดเวลารับคำสั่งซื้อ และข้อความที่ลูกค้าเห็นตอนร้านปิด">
      {(v) => {
        const days = v.schedule.days;
        const setDay = (i: number, patch: Partial<(typeof days)[number]>) =>
          form.update({ schedule: { ...v.schedule, days: days.map((d, j) => (j === i ? { ...d, ...patch } : d)) } });
        // คัดลอกเวลาของวันจันทร์ไปทุกวันที่เปิด
        const copyMonday = () => {
          const m = days[1];
          form.update({ schedule: { ...v.schedule, days: days.map((d) => (d.closed ? d : { ...d, open: m.open, close: m.close })) } });
        };

        return (
          <>
            {status && (
              <div className={styles.statusBanner} data-open={status.open}>
                <span className={styles.statusDot} aria-hidden />
                <Text size="2" weight="medium">
                  {status.open ? "ตอนนี้ร้านเปิดรับคำสั่งซื้อ" : `ตอนนี้ร้านปิด — ${status.message}`}
                </Text>
                <Text size="1" ml="auto" style={{ opacity: 0.8 }}>สวิตช์เปิด/ปิดด่วนอยู่ที่เมนูด้านซ้าย</Text>
              </div>
            )}

            <SettingsCard
              icon={CalendarClock}
              title="เวลาทำการอัตโนมัติ"
              description="ร้านจะเปิด–ปิดรับคำสั่งซื้อเองตามเวลา (เวลาประเทศไทย)"
              action={<Switch checked={v.schedule.enabled} onCheckedChange={(enabled) => form.update({ schedule: { ...v.schedule, enabled } })} aria-label="เปิดใช้เวลาทำการ" />}
            >
              {v.schedule.enabled ? (
                <>
                  <div className={styles.days}>
                    {days.map((d, i) => (
                      <div key={i} className={styles.day}>
                        <Text size="2" weight="medium">{DAYS[i]}</Text>
                        <Switch size="1" checked={!d.closed} onCheckedChange={(on) => setDay(i, { closed: !on })} aria-label={`เปิดวัน${DAYS[i]}`} />
                        {d.closed ? (
                          <Text size="2" color="gray">หยุด</Text>
                        ) : (
                          <div className={styles.dayTimes}>
                            <TextField.Root size="2" type="time" value={d.open} onChange={(e) => setDay(i, { open: e.target.value })} aria-label="เวลาเปิด" />
                            <Text size="2" color="gray">ถึง</Text>
                            <TextField.Root size="2" type="time" value={d.close} onChange={(e) => setDay(i, { close: e.target.value })} aria-label="เวลาปิด" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button size="1" variant="soft" mt="3" onClick={copyMonday} disabled={days[1].closed}>
                    ใช้เวลาของวันจันทร์กับทุกวันที่เปิด
                  </Button>
                </>
              ) : (
                <Text size="2" color="gray">ปิดอยู่ — ร้านเปิด/ปิดตามสวิตช์ด่วนเท่านั้น</Text>
              )}
            </SettingsCard>

            <SettingsCard icon={MessageSquareOff} title="ข้อความเมื่อร้านปิด" description="แสดงบนหน้าร้านและหน้าสั่งซื้อ">
              <FormTextArea label="" rows={3} maxLength={300} value={v.closedMessage} onChange={(e) => form.update({ closedMessage: e.target.value })} />
              <Hint>{v.closedMessage.length}/300 ตัวอักษร · ถ้าเปิดเวลาทำการ ระบบจะต่อท้ายด้วยเวลาเปิดของวันนั้นให้</Hint>
            </SettingsCard>
          </>
        );
      }}
    </SectionPage>
  );
}
