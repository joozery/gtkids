"use client";

import { Flex, Switch, Text, TextField } from "@radix-ui/themes";
import { Radio } from "lucide-react";
import { LiveStudio } from "@/components/live/live-studio";
import { AdminPageHeader } from "../page-header";
import { useSettingsSection } from "../settings/use-settings-section";
import { Hint, SectionPage, SettingsCard } from "../settings/settings-ui";

export function LivesAdminView() {
  return (
    <>
      <AdminPageHeader title="ไลฟ์ขายของ" subtitle="สร้างห้องไลฟ์ ปักตะกร้าสินค้า และเริ่มไลฟ์ — ผู้ชมดูได้ที่หน้า /live" />
      <Flex direction="column" gap="5">
        <LiveStudio base="/admin/lives" settingsHint="ระบบไลฟ์ปิดอยู่ — เปิดสวิตช์ “เปิดระบบไลฟ์” ด้านล่างก่อน" />
        <LiveSettings />
      </Flex>
    </>
  );
}

function LiveSettings() {
  const form = useSettingsSection("live");
  return (
    <SectionPage form={form} title="ตั้งค่าระบบไลฟ์" description="เปิด/ปิดระบบ และช่องทางส่งสัญญาณของร้าน">
      {({ live }) => {
        const set = (patch: Partial<typeof live>) => form.update({ live: { ...live, ...patch } });
        return (
          <SettingsCard
            icon={Radio}
            title="ระบบไลฟ์ขายของ"
            description="เปิดแล้วหน้าร้านจะมีหน้า /live และแอดมินสร้างห้องไลฟ์ได้"
            action={<Switch checked={live.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label="เปิดระบบไลฟ์" />}
          >
            {live.enabled ? (
              <Flex direction="column" gap="3">
                <Text as="label" size="2">
                  <Flex gap="2" align="center">
                    <Switch checked={live.affiliateAllowed} onCheckedChange={(affiliateAllowed) => set({ affiliateAllowed })} />
                    ให้นายหน้าที่อนุมัติแล้วไลฟ์ได้ (ปักตะกร้าด้วยลิงก์นายหน้าของตัวเอง)
                  </Flex>
                </Text>
                <div>
                  <Text as="div" size="2" mb="1" weight="medium">ที่อยู่ส่งสัญญาณ (RTMP) — ตั้งภายหลังได้</Text>
                  <TextField.Root placeholder="rtmp://live.example.com/live" value={live.ingestUrl} onChange={(e) => set({ ingestUrl: e.target.value })} />
                </div>
                <div>
                  <Text as="div" size="2" mb="1" weight="medium">ที่อยู่เล่นภาพ (HLS) — ตั้งภายหลังได้</Text>
                  <TextField.Root placeholder="https://live.example.com/hls" value={live.playbackBase} onChange={(e) => set({ playbackBase: e.target.value })} />
                </div>
                <div>
                  <Text as="div" size="2" mb="1" weight="medium">ที่อยู่ไลฟ์จากกล้องในเบราว์เซอร์ (WHIP) — ตั้งภายหลังได้</Text>
                  <TextField.Root placeholder="https://live.example.com:8889" value={live.whipBase} onChange={(e) => set({ whipBase: e.target.value })} />
                </div>
                <Hint>
                  ถ้ายังไม่มีระบบสตรีมของร้านเอง ให้ผู้ไลฟ์วางลิงก์ไลฟ์ YouTube/Facebook ในห้องไลฟ์แทนได้ · เมื่อเชื่อมระบบสตรีมแล้ว ระบบจะสร้าง stream key ให้แต่ละห้องและเล่นภาพที่ {"{ที่อยู่เล่นภาพ}"}/{"{stream key}"}/index.m3u8
                </Hint>
              </Flex>
            ) : (
              <Text size="2" color="gray">ปิดอยู่ — หน้า /live และการสร้างห้องไลฟ์จะใช้งานไม่ได้</Text>
            )}
          </SettingsCard>
        );
      }}
    </SectionPage>
  );
}
