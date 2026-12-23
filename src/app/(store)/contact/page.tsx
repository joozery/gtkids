import type { Metadata } from "next";
import NextLink from "next/link";
import { Container } from "@radix-ui/themes";
import { MessagesSquare } from "lucide-react";
import { ContactChannels } from "@/components/contact/contact-channels";
import { ContactForm } from "@/components/contact/contact-form";
import styles from "@/components/contact/contact.module.css";

export const metadata: Metadata = { title: "ติดต่อเรา" };

export default function ContactPage() {
  return (
    <Container size="4" px="4" py="6">
      <header className={styles.hero}>
        <span className={styles.heroIcon}><MessagesSquare size={28} aria-hidden /></span>
        <div>
          <h1>ติดต่อเรา</h1>
          <p>สอบถามสินค้า ไซส์ หรือการสั่งซื้อได้ทุกช่องทาง</p>
        </div>
      </header>

      <div className={styles.layout}>
        <aside>
          <ContactChannels />
          <NextLink href="/faq" className={styles.help}>
            <b>ดูคำถามที่พบบ่อยก่อนไหม?</b>
            <span>คำตอบเรื่องการสั่งซื้อ การจัดส่ง และการเปลี่ยนสินค้า</span>
          </NextLink>
        </aside>
        <section className={styles.panel}>
          <h2>ส่งข้อความถึงเรา</h2>
          <p>ฝากชื่อและเบอร์ไว้ ทีมงานจะติดต่อกลับโดยเร็วที่สุด</p>
          <ContactForm />
        </section>
      </div>
    </Container>
  );
}
