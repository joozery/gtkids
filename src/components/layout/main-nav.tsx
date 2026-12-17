"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { DropdownMenu } from "@radix-ui/themes";
import { ChevronDown } from "lucide-react";
import type { Category } from "@/lib/types";
import { helpLinks, mainLinks } from "@/lib/site";
import styles from "./header.module.css";

type NavCategory = Pick<Category, "slug" | "name">;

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
      <NavDropdown label="หมวดหมู่" items={categories.map((c) => ({ href: `/products?category=${c.slug}`, label: c.name }))} />
      {rest.map(link)}
      <NavDropdown
        label="ช่วยเหลือ"
        items={[...helpLinks]}
        active={helpLinks.some((l) => isActive(pathname, l.href))}
      />
    </nav>
  );
}

function NavDropdown({ label, items, active }: { label: string; items: { href: string; label: string }[]; active?: boolean }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        <button type="button" className={styles.navLink} data-active={active}>
          {label} <ChevronDown size={14} aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        {items.map((i) => (
          <DropdownMenu.Item key={i.href} asChild>
            <NextLink href={i.href}>{i.label}</NextLink>
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
