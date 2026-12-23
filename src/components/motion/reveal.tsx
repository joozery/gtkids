"use client";

import type { ComponentProps, CSSProperties, ReactNode } from "react";
import NextLink from "next/link";
import { Grid } from "@radix-ui/themes";
import { motion, type Variants } from "motion/react";

const EASE = [0.2, 0.7, 0.2, 1] as const;
const VIEWPORT = { once: true, margin: "0px 0px -80px 0px" } as const;

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};
const listVariants = (stagger: number, delay: number): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

/** จางเข้า + เลื่อนขึ้นเมื่อเลื่อนมาถึง (ทำครั้งเดียว) */
export function Reveal({ children, delay = 0, y = 28, className, style }: { children: ReactNode; delay?: number; y?: number; className?: string; style?: CSSProperties }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** กลุ่มที่ลูกๆ (StaggerItem / StaggerLink) ทยอยเข้าทีละชิ้น */
export function Stagger({ children, className, stagger = 0.07, delay = 0, style }: { children: ReactNode; className?: string; stagger?: number; delay?: number; style?: CSSProperties }) {
  return (
    <motion.div className={className} style={style} variants={listVariants(stagger, delay)} initial="hidden" whileInView="show" viewport={VIEWPORT}>
      {children}
    </motion.div>
  );
}

/** Stagger ที่เป็น Grid ของ Radix (รับ props ของ Grid ได้ทั้งหมด) */
const MotionGrid = motion.create(Grid);
export function StaggerGrid({ children, stagger = 0.06, ...grid }: { children: ReactNode; stagger?: number } & Omit<ComponentProps<typeof Grid>, "ref" | "asChild">) {
  return (
    <MotionGrid {...(grid as object)} variants={listVariants(stagger, 0)} initial="hidden" whileInView="show" viewport={VIEWPORT}>
      {children}
    </MotionGrid>
  );
}

export function StaggerItem({ children, className, style, lift = false }: { children: ReactNode; className?: string; style?: CSSProperties; lift?: boolean }) {
  return (
    <motion.div className={className} style={style} variants={itemVariants} whileHover={lift ? { y: -4, transition: { duration: 0.18 } } : undefined}>
      {children}
    </motion.div>
  );
}

/** ลิงก์ที่เป็นสมาชิกของ Stagger โดยตรง (ไม่ครอบ div เพิ่ม จึงไม่กระทบ CSS ของ grid) */
const MotionLink = motion.create(NextLink);
export function StaggerLink({ children, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <MotionLink {...(props as object)} href={props.href} variants={itemVariants}>
      {children}
    </MotionLink>
  );
}
