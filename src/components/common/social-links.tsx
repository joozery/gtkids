import { getSocials } from "@/server/queries/catalog";
import { SocialIcon } from "@/components/icons/social-icon";
import styles from "./social-links.module.css";

type Props = {
  tone?: "brand" | "mono";
  size?: number;
  /** แสดงชื่อ/แฮนเดิลข้างไอคอน */
  showHandle?: boolean;
  direction?: "row" | "column";
  className?: string;
};

export async function SocialLinks({ tone = "mono", size = 16, showHandle = true, direction = "row", className }: Props) {
  const socials = await getSocials();
  return (
    <ul className={`${styles.list} ${className ?? ""}`} data-direction={direction}>
      {socials.map((s) => {
        const content = (
          <>
            <SocialIcon id={s.id} tone={tone} size={size} />
            {showHandle ? <span>{s.handle}</span> : <span className="sr-only">{s.label}</span>}
          </>
        );
        return (
          <li key={s.id}>
            {s.href ? (
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.item} aria-label={`${s.label} ${s.handle}`}>
                {content}
              </a>
            ) : (
              <span className={styles.item}>{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
