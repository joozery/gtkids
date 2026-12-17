import Image from "next/image";
import NextLink from "next/link";
import { site } from "@/lib/site";
import styles from "./header.module.css";

export function Logo() {
  return (
    <NextLink href="/" aria-label={`${site.name} หน้าแรก`} className={styles.logoLink}>
      <Image src="/images/logo.png" alt={site.name} width={210} height={98} loading="eager" className={styles.logo} />
    </NextLink>
  );
}
