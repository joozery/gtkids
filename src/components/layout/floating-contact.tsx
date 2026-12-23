"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessageCircle, X } from "lucide-react";
import { socials } from "@/lib/site";
import { SocialIcon } from "@/components/icons/social-icon";
import styles from "./floating-contact.module.css";

/** ปุ่มติดต่อลอยมุมขวาล่าง — กดแล้วขยายเป็น LINE / Facebook / TikTok (เฉพาะช่องทางที่มีลิงก์) + ปุ่มขึ้นบนสุด */
export function FloatingContact() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const links = socials.filter((s) => s.href);
  // หน้ากรอกที่อยู่/ชำระเงินมีปุ่มสำคัญมุมขวาล่าง — ไม่ให้ปุ่มลอยบัง
  const hidden = usePathname() === "/checkout";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (hidden) return null;

  return (
    <div ref={root} className={styles.root} data-open={open}>
      <button
        type="button"
        className={styles.top}
        data-show={scrolled}
        aria-label="กลับขึ้นด้านบน"
        tabIndex={scrolled ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <ArrowUp size={18} aria-hidden />
      </button>

      <ul className={styles.list} id="floating-contact-list" hidden={!open}>
        {links.map((s, i) => (
          <li key={s.id} style={{ "--i": i } as React.CSSProperties}>
            <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.item} aria-label={`${s.label} ${s.handle}`}>
              <span className={styles.label}>{s.label}</span>
              <span className={styles.icon}><SocialIcon id={s.id} size={26} /></span>
            </a>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={styles.fab}
        aria-expanded={open}
        aria-controls="floating-contact-list"
        aria-label={open ? "ปิดช่องทางติดต่อ" : "ติดต่อร้าน"}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X size={24} aria-hidden /> : <MessageCircle size={26} aria-hidden />}
        {!open && <span className={styles.fabText}>ติดต่อเรา</span>}
      </button>
    </div>
  );
}
