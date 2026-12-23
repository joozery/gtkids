import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import { Container } from "@radix-ui/themes";
import { ArrowRight, Feather, Heart, MessageCircle, Smile } from "lucide-react";
import { site } from "@/lib/site";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { FeatureStrip } from "@/components/common/feature-strip";
import styles from "@/components/info/about.module.css";

export const metadata: Metadata = { title: "เกี่ยวกับเรา" };

const VALUES = [
  { icon: Feather, title: "นุ่ม ใส่สบาย", text: "เลือกเนื้อผ้าอ่อนโยนต่อผิว ระบายอากาศดี เหมาะกับการวิ่งเล่นทั้งวัน" },
  { icon: Smile, title: "น่ารัก ไม่เหมือนใคร", text: "ตั้งแต่ชุดใส่เล่นสบายๆ ไปจนถึงชุดออกงานสุดพิเศษ ให้น้องมั่นใจในทุกโอกาส" },
  { icon: Heart, title: "ใส่ใจพ่อแม่", text: "มีตารางไซส์ช่วยเลือก ติดตามพัสดุได้ และเปลี่ยนสินค้าได้ภายใน 7 วัน" },
];

export default function AboutPage() {
  return (
    <Container size="4" px="4" py="6">
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <span className={styles.eyebrow}>เกี่ยวกับเรา</span>
          <h1>{site.name} <em>{site.slogan}</em></h1>
          <p>{site.description}</p>
        </div>
        <div className={styles.heroImg}>
          <Image src="/images/hero-kids.png" alt="เด็กๆ ในชุด GT Kids" width={560} height={400} sizes="(max-width: 860px) 100vw, 520px" priority />
        </div>
      </section>

      <Reveal><section className={styles.section}>
        <div className={styles.story}>
          <div>
            <div className={styles.head}>
              <small>เรื่องของเรา</small>
              <h2>เราตั้งใจคัดสรรเพื่อน้องๆ</h2>
            </div>
            <p>
              เราตั้งใจคัดสรรเสื้อผ้าเด็กที่ทั้งน่ารักและใส่สบาย เลือกเนื้อผ้าที่อ่อนโยนต่อผิว
              ระบายอากาศดี เหมาะกับการใช้ชีวิตประจำวันของน้องๆ
            </p>
            <p>เพราะเราเชื่อว่าทุกวันควรเป็นวันที่ดีของน้อง ตั้งแต่ชุดใส่เล่นสบายๆ ไปจนถึงชุดออกงานสุดพิเศษ</p>
          </div>
          <blockquote className={styles.quote} style={{ margin: 0 }}>
            “ทุกวันควรเป็นวันที่ดีของน้อง”
            <span>{site.tagline}</span>
          </blockquote>
        </div>
      </section></Reveal>

      <section className={styles.section}>
        <Reveal>
        <div className={styles.head}>
          <small>สิ่งที่เราใส่ใจ</small>
          <h2>ทำไมคุณพ่อคุณแม่เลือก {site.name}</h2>
        </div>
        </Reveal>
        <Stagger className={styles.values} stagger={0.1}>
          {VALUES.map((v) => (
            <StaggerItem key={v.title} className={styles.value} lift>
              <span className={styles.valueIcon}><v.icon size={24} aria-hidden /></span>
              <b>{v.title}</b>
              <span>{v.text}</span>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className={styles.section}>
        <FeatureStrip />
      </section>

      <Reveal><div className={styles.cta}>
        <div>
          <b>มีคำถาม หรืออยากให้ช่วยเลือกไซส์?</b>
          <span>ทักมาคุยกับเราได้เลย ยินดีให้คำแนะนำ</span>
        </div>
        <div className={styles.ctaBtns}>
          <NextLink href="/products" className={`${styles.btn} ${styles.btnMain}`}>เลือกซื้อสินค้า <ArrowRight size={16} aria-hidden /></NextLink>
          <NextLink href="/contact" className={`${styles.btn} ${styles.btnGhost}`}><MessageCircle size={16} aria-hidden /> ติดต่อเรา</NextLink>
        </div>
      </div></Reveal>
    </Container>
  );
}
