import type { ReactNode } from "react";
import NextLink from "next/link";
import { Container } from "@radix-ui/themes";
import { PageBanner } from "@/components/common/page-banner";
import styles from "./legal.module.css";

export const LEGAL_UPDATED = "22 ธันวาคม 2569";

/** โครงหน้าเอกสารทางกฎหมาย: หัวข้อ + เนื้อหาอ่านง่าย + ลิงก์ไปเอกสารอื่น */
export function LegalPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <>
      <PageBanner title={title} subtitle={subtitle} />
      <Container size="3" px="4" py="6">
        <article className={styles.doc}>
          <p className={styles.updated}>อัปเดตล่าสุด {LEGAL_UPDATED}</p>
          {children}
        </article>
        <nav className={styles.related} aria-label="เอกสารที่เกี่ยวข้อง">
          <NextLink href="/privacy">นโยบายความเป็นส่วนตัว</NextLink>
          <NextLink href="/terms">ข้อกำหนดการใช้บริการ</NextLink>
          <NextLink href="/data-deletion">การขอลบข้อมูล</NextLink>
          <NextLink href="/contact">ติดต่อเรา</NextLink>
        </nav>
      </Container>
    </>
  );
}
