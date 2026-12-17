import NextLink from "next/link";
import { Button, Flex, Heading, Text } from "@radix-ui/themes";
import { ArrowRight, Ruler, Scale, ShieldCheck } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import { SizeFinder } from "@/components/info/size-finder";
import styles from "./size-faq.module.css";

const steps = [
  { icon: Ruler, title: "วัดส่วนสูงน้อง", text: "ยืนชิดผนัง วัดจากส้นเท้าถึงศีรษะ" },
  { icon: Scale, title: "เทียบกับตาราง", text: "ใช้ส่วนสูงเป็นหลัก น้ำหนักประกอบ" },
  { icon: ShieldCheck, title: "ก้ำกึ่งเลือกใหญ่", text: "อยู่ระหว่างไซส์ เลือกไซส์ถัดไป" },
];

export async function SizeGuideSection() {
  const { sizeChart } = await getStoreContent();
  return (
    <section className={styles.sizeBand} aria-labelledby="size-guide-title">
      <div className={styles.sizeIntro}>
        <Text size="1" weight="bold" className={styles.eyebrow}>SIZE GUIDE</Text>
        <Heading as="h2" id="size-guide-title" size={{ initial: "5", md: "6" }} className="brand-text">
          เทียบไซส์เสื้อผ้า
        </Heading>
        <Text as="p" size="2" color="gray">กรอกส่วนสูงของน้อง ระบบจะแนะนำไซส์ที่พอดีให้ทันที</Text>
        <ol className={styles.steps}>
          {steps.map((s) => (
            <li key={s.title}>
              <span className={styles.stepIcon}><s.icon size={16} aria-hidden /></span>
              <span>
                <b>{s.title}</b>
                <span>{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <Flex>
          <Button asChild variant="outline" size="2" radius="full">
            <NextLink href="/size-guide">ดูตารางไซส์เต็ม <ArrowRight size={14} /></NextLink>
          </Button>
        </Flex>
      </div>
      <SizeFinder chart={sizeChart} />
    </section>
  );
}
