import Image from "next/image";
import NextLink from "next/link";
import { ArrowRight, Sun } from "lucide-react";
import styles from "./home.module.css";

export function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span><Sun aria-hidden size={24} /> GT KIDS</span>
        <h1>เสื้อผ้าเด็ก<br />ใส่สนุกทุกวัน</h1>
        <p>ผ้านุ่ม ใส่สบาย พร้อมลุยทุกการเล่น</p>
        <NextLink href="/products">เลือกซื้อสินค้า <ArrowRight size={19} /></NextLink>
      </div>
      <Image src="/images/kids-sky.webp" alt="เด็กสองคนในเสื้อลายทางและชุดเอี๊ยมยีนส์หัวเราะด้วยกัน"
        width={1536} height={1024} preload unoptimized className={styles.heroImage} />
    </section>
  );
}
