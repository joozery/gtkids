"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Suspense, useRef, useState } from "react";
import { DropdownMenu } from "@radix-ui/themes";
import { ChevronDown, HelpCircle, Info, LayoutGrid, MessageCircle, type LucideIcon } from "lucide-react";
import type { Category } from "@/lib/types";
import { helpLinks, mainLinks } from "@/lib/site";
import styles from "./header.module.css";

type NavCategory = Pick<Category, "slug" | "name" | "image">;

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

/** ไฮไลต์เมนูตาม URL — อ่าน URL ภายใน Suspense เพื่อให้หน้าที่สร้างตอนรันไทม์ (เช่นหน้าสินค้าใหม่) prerender ได้ */
export function MainNav({ categories }: { categories: NavCategory[] }) {
  return (
    <Suspense fallback={<NavLinks categories={categories} pathname="" />}>
      <ActiveNav categories={categories} />
    </Suspense>
  );
}

function ActiveNav({ categories }: { categories: NavCategory[] }) {
  return <NavLinks categories={categories} pathname={usePathname()} />;
}

function NavLinks({ categories, pathname }: { categories: NavCategory[]; pathname: string }) {
  const [home, all, ...rest] = mainLinks;

  const link = (l: { href: string; label: string }) => (
    <NextLink key={l.href} href={l.href} className={styles.navLink} data-active={isActive(pathname, l.href)}>
      {l.label}
    </NextLink>
  );

  return (
    <nav aria-label="เมนูหลัก" className={styles.mainNav}>
      {link(home)}
      {link(all)}
      <NavDropdown variant="categories" label="หมวดหมู่" items={categories.map((c) => ({ href: `/products?category=${c.slug}`, label: c.name, image: c.image }))} />
      {rest.map(link)}
      <NavDropdown
        variant="help"
        label="ช่วยเหลือ"
        items={[...helpLinks]}
        active={helpLinks.some((l) => isActive(pathname, l.href))}
      />
    </nav>
  );
}

const helpMeta: Record<string, { icon: LucideIcon; hint: string }> = {
  "/faq": { icon: HelpCircle, hint: "ตอบเรื่องสั่งซื้อ ชำระเงิน จัดส่ง" },
  "/about": { icon: Info, hint: "รู้จัก GT Kids มากขึ้น" },
  "/contact": { icon: MessageCircle, hint: "ทักแอดมินได้ทุกวัน" },
};

const webp = (src: string) =>
  src.replace(/^\/images\/categories\/(tshirt|dress|set|jacket|pants|shorts|baby)\.png$/, "/images/categories/$1.webp");

/** เมนูย่อย: เปิดเมื่อชี้ (เดสก์ท็อป) หรือคลิก — หน่วงเวลาปิดเล็กน้อยกันเมนูหายตอนเลื่อนเมาส์ */
function NavDropdown({
  label,
  items,
  active,
  variant,
}: {
  label: string;
  items: { href: string; label: string; image?: string }[];
  active?: boolean;
  variant: "categories" | "help";
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hoverOpen = (v: boolean) => {
    clearTimeout(timer.current);
    if (v) setOpen(true);
    else timer.current = setTimeout(() => setOpen(false), 120);
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger>
        <button
          type="button"
          className={styles.navLink}
          data-active={active}
          data-open={open || undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && hoverOpen(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && hoverOpen(false)}
        >
          {label} <ChevronDown size={14} aria-hidden className={styles.chev} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        className={variant === "categories" ? styles.menuWide : styles.menu}
        sideOffset={10}
        align="start"
        onPointerEnter={() => hoverOpen(true)}
        onPointerLeave={() => hoverOpen(false)}
      >
        {variant === "categories" ? (
          <>
            <div className={styles.menuGrid}>
              {items.map((i) => (
                <DropdownMenu.Item key={i.href} asChild className={styles.catItem}>
                  <NextLink href={i.href}>
                    <span className={styles.catThumb}>
                      {i.image && <Image src={webp(i.image)} alt="" width={44} height={44} />}
                    </span>
                    {i.label}
                  </NextLink>
                </DropdownMenu.Item>
              ))}
            </div>
            <DropdownMenu.Item asChild className={styles.menuFooter}>
              <NextLink href="/products">
                <LayoutGrid size={15} aria-hidden /> ดูสินค้าทั้งหมด
              </NextLink>
            </DropdownMenu.Item>
          </>
        ) : (
          items.map((i) => {
            const meta = helpMeta[i.href];
            const Icon = meta?.icon ?? Info;
            return (
              <DropdownMenu.Item key={i.href} asChild className={styles.helpItem}>
                <NextLink href={i.href}>
                  <span className={styles.helpIcon}><Icon size={17} aria-hidden /></span>
                  <span>
                    <b>{i.label}</b>
                    {meta && <small>{meta.hint}</small>}
                  </span>
                </NextLink>
              </DropdownMenu.Item>
            );
          })
        )}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
