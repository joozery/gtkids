"use client";

import Image from "next/image";
import NextLink from "next/link";
import { Dialog, VisuallyHidden } from "@radix-ui/themes";
import { ChevronRight, Home, LayoutGrid, Menu, PackageSearch, Ruler, X } from "lucide-react";
import type { Category } from "@/lib/types";
import { helpLinks, mainLinks, type Social } from "@/lib/site";
import { SocialIcon } from "@/components/icons/social-icon";
import { Logo } from "./logo";
import styles from "./mobile-menu.module.css";

const webp = (src: string) =>
  src.replace(/^\/images\/categories\/(tshirt|dress|set|jacket|pants|shorts|baby)\.png$/, "/images/categories/$1.webp");

const MAIN_ICONS = { "/": Home, "/products": LayoutGrid, "/size-guide": Ruler, "/track": PackageSearch } as const;

/** เมนูมือถือ: แผงเลื่อนจากซ้าย ปุ่มใหญ่ กดง่าย — ปิดเองเมื่อเลือกลิงก์ */
export function MobileMenu({ categories, socials }: { categories: Pick<Category, "slug" | "name" | "image">[]; socials: Social[] }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger>
        <button type="button" className={styles.trigger} aria-label="เปิดเมนู">
          <Menu size={26} aria-hidden />
        </button>
      </Dialog.Trigger>
      <Dialog.Content className={styles.drawer} aria-describedby={undefined}>
        <VisuallyHidden><Dialog.Title>เมนู</Dialog.Title></VisuallyHidden>
        <div className={styles.head}>
          <Logo />
          <Dialog.Close>
            <button type="button" className={styles.close} aria-label="ปิดเมนู"><X size={22} aria-hidden /></button>
          </Dialog.Close>
        </div>

        <nav className={styles.body} aria-label="เมนูหลัก">
          <ul className={styles.main}>
            {mainLinks.map((l) => {
              const Icon = MAIN_ICONS[l.href as keyof typeof MAIN_ICONS] ?? ChevronRight;
              return (
                <li key={l.href}>
                  <Dialog.Close>
                    <NextLink href={l.href} className={styles.row}>
                      <span className={styles.rowIcon}><Icon size={20} aria-hidden /></span>
                      {l.label}
                      <ChevronRight size={18} className={styles.chev} aria-hidden />
                    </NextLink>
                  </Dialog.Close>
                </li>
              );
            })}
          </ul>

          {categories.length > 0 && (
            <>
              <h2 className={styles.title}>หมวดหมู่</h2>
              <ul className={styles.cats}>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Dialog.Close>
                      <NextLink href={`/products?category=${c.slug}`} className={styles.cat}>
                        <span className={styles.thumb}>{c.image && <Image src={webp(c.image)} alt="" width={64} height={64} />}</span>
                        <span>{c.name}</span>
                      </NextLink>
                    </Dialog.Close>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className={styles.title}>ช่วยเหลือ</h2>
          <ul className={styles.help}>
            {helpLinks.map((l) => (
              <li key={l.href}>
                <Dialog.Close>
                  <NextLink href={l.href} className={styles.helpLink}>{l.label}<ChevronRight size={16} aria-hidden /></NextLink>
                </Dialog.Close>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.foot}>
          <span>ติดต่อร้าน</span>
          <div>
            {socials.filter((s) => s.href).map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" className={styles.social} aria-label={`${s.label} ${s.handle}`}>
                <SocialIcon id={s.id} size={24} />
              </a>
            ))}
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
