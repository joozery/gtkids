import { ArrowUpRight } from "lucide-react";
import { getSocials } from "@/server/queries/catalog";
import { SocialIcon } from "@/components/icons/social-icon";
import styles from "./contact.module.css";

const HINT = { line: "ตอบไวที่สุด แชทได้เลย", facebook: "ทักข้อความเพจ", tiktok: "ติดตามคลิปสินค้า" } as const;

export async function ContactChannels() {
  const socials = await getSocials();
  return (
    <ul className={styles.channels}>
      {socials.map((s) => {
        const inner = (
          <>
            <span className={styles.chIcon}><SocialIcon id={s.id} tone="brand" size={30} /></span>
            <span className={styles.chText}>
              <small>{s.label}</small>
              <b>{s.handle}</b>
              <em>{HINT[s.id]}</em>
            </span>
            {s.href && <ArrowUpRight size={18} className={styles.chGo} aria-hidden />}
          </>
        );
        return (
          <li key={s.id}>
            {s.href ? (
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.channel}>{inner}</a>
            ) : (
              <div className={styles.channel} data-static>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
