import NextLink from "next/link";
import { Button, Heading, Text } from "@radix-ui/themes";
import { ArrowRight, MessageCircleQuestion } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import { getSocials } from "@/server/queries/catalog";
import { SocialIcon } from "@/components/icons/social-icon";
import { FaqList } from "@/components/info/faq-list";
import styles from "./size-faq.module.css";

export async function FaqSection() {
  const { faq } = await getStoreContent();
  const line = (await getSocials()).find((s) => s.id === "line");
  return (
    <section className={styles.faqWrap} aria-labelledby="faq-title">
      <div className={styles.faqIntro}>
        <Text size="1" weight="bold" className={styles.eyebrow}>FAQ</Text>
        <Heading as="h2" id="faq-title" size={{ initial: "5", md: "6" }} className="brand-text">
          คำถามที่พบบ่อย
        </Heading>
        <Text as="p" size="2" color="gray">รวมคำตอบเรื่องการสั่งซื้อ ชำระเงิน และการจัดส่ง</Text>
      </div>
      <div className={styles.faqList}>
        <FaqList items={faq.slice(0, 6)} />
      </div>
      <div className={styles.faqHelp}>
        <div className={styles.helpCard}>
          <span className={styles.helpIcon}><MessageCircleQuestion size={20} aria-hidden /></span>
          <div>
            <Text as="p" size="2" weight="bold">ยังมีคำถามอยู่ใช่ไหม?</Text>
            <Text as="p" size="1" color="gray">ทักแอดมินได้เลย ตอบไวทุกวัน</Text>
          </div>
          {line?.href && (
            <Button asChild size="2" radius="full" className={styles.lineBtn}>
              <a href={line.href} target="_blank" rel="noopener noreferrer">
                <SocialIcon id="line" tone="mono" size={16} /> แชท LINE
              </a>
            </Button>
          )}
        </div>
        <NextLink href="/faq" className={styles.moreLink}>
          ดูคำถามทั้งหมด <ArrowRight size={14} />
        </NextLink>
      </div>
    </section>
  );
}
