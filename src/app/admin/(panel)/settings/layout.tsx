import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SettingsNav } from "@/components/admin/settings/settings-nav";
import styles from "@/components/admin/settings/settings.module.css";

export const metadata: Metadata = { title: { default: "ตั้งค่า", template: "%s · ตั้งค่า | หลังบ้าน GT Kids" } };

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminPageHeader title="ตั้งค่า" subtitle="จัดการร้าน หน้าร้าน และการเชื่อมต่อ" />
      <div className={styles.layout}>
        <SettingsNav />
        <div>{children}</div>
      </div>
    </>
  );
}
