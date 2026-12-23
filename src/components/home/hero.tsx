import { Fragment } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { ArrowRight, Sun } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import styles from "./home.module.css";

const DEFAULT_IMAGE = "/images/kids-sky.webp";

export async function Hero() {
  const { hero } = (await getStoreContent()).storefront;
  const lines = hero.title.split("\n");
  const custom = Boolean(hero.image);
  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        {hero.eyebrow && <span><Sun aria-hidden size={24} /> {hero.eyebrow}</span>}
        <h1>
          {lines.map((l, i) => (
            <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>
          ))}
        </h1>
        {hero.subtitle && <p>{hero.subtitle}</p>}
        {hero.buttonText && hero.buttonHref && (
          <NextLink href={hero.buttonHref}>{hero.buttonText} <ArrowRight size={19} /></NextLink>
        )}
      </div>
      <Image src={hero.image || DEFAULT_IMAGE} alt={custom ? hero.title.replace(/\n/g, " ") : "เด็กสองคนในเสื้อลายทางและชุดเอี๊ยมยีนส์หัวเราะด้วยกัน"}
        width={1536} height={1024} preload unoptimized className={styles.heroImage} />
    </section>
  );
}
