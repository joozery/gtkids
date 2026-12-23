"use client";

import { motion } from "motion/react";

/** เปลี่ยนหน้าแล้วเนื้อหาจางเข้า (template สร้างใหม่ทุกครั้งที่เปลี่ยน route) */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}
