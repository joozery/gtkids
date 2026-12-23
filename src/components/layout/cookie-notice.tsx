"use client";

import NextLink from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Cookie } from "lucide-react";
import styles from "./cookie-notice.module.css";

const KEY = "gtkids-cookie-ack";

/** แจ้งว่าเว็บเก็บเฉพาะข้อมูลที่จำเป็น (ไม่มีคุกกี้โฆษณา) — กดรับทราบแล้วไม่ขึ้นอีก */
export function CookieNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านจาก localStorage ได้เฉพาะฝั่ง client หลัง hydrate
      if (!localStorage.getItem(KEY)) setShow(true);
    } catch {
      /* เบราว์เซอร์บล็อก storage — ไม่แสดง */
    }
  }, []);

  function ack() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setShow(false);
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          className={styles.notice}
          role="region"
          aria-label="การเก็บข้อมูลในเบราว์เซอร์"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", stiffness: 260, damping: 26, delay: 1 }}
        >
          <span className={styles.icon}><Cookie size={22} aria-hidden /></span>
          <p>
            เว็บไซต์นี้เก็บเฉพาะข้อมูลที่จำเป็น เช่น ตะกร้าสินค้า ไว้ในเครื่องของคุณ ไม่มีคุกกี้โฆษณา{" "}
            <NextLink href="/privacy#cookies">อ่านรายละเอียด</NextLink>
          </p>
          <motion.button type="button" className={styles.btn} onClick={ack} whileTap={{ scale: 0.95 }}>รับทราบ</motion.button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
