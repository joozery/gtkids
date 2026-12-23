"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Code2, HelpCircle, LayoutTemplate, Plug, Ruler, Store, Truck, Wallet, type LucideIcon } from "lucide-react";
import styles from "./settings.module.css";

type Item = { href: string; label: string; desc: string; icon: LucideIcon };

const groups: { title: string; items: Item[] }[] = [
  {
    title: "ร้านค้า",
    items: [
      { href: "/admin/settings/store", label: "เปิด–ปิดร้าน", desc: "เวลาทำการ ข้อความตอนปิด", icon: Store },
      { href: "/admin/settings/orders", label: "การสั่งซื้อและจัดส่ง", desc: "ค่าส่ง เวลาชำระ ผู้ส่ง", icon: Truck },
      { href: "/admin/settings/payment", label: "การชำระเงิน", desc: "พร้อมเพย์ บัญชีธนาคาร", icon: Wallet },
    ],
  },
  {
    title: "หน้าร้าน",
    items: [
      { href: "/admin/settings/storefront", label: "ปรับแต่งหน้าร้าน", desc: "แบนเนอร์ ประกาศ โซเชียล", icon: LayoutTemplate },
      { href: "/admin/settings/sizes", label: "ตารางไซส์", desc: "ตารางเทียบไซส์ในหน้าสินค้า", icon: Ruler },
      { href: "/admin/settings/faq", label: "คำถามที่พบบ่อย", desc: "หน้า FAQ ของร้าน", icon: HelpCircle },
    ],
  },
  {
    title: "ระบบ",
    items: [
      { href: "/admin/settings/integrations", label: "การเชื่อมต่อ", desc: "LINE · Facebook · Instagram", icon: Plug },
      { href: "/admin/settings/api", label: "API สต็อก", desc: "เชื่อมแพลตฟอร์มอื่น", icon: Code2 },
    ],
  },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="หมวดการตั้งค่า">
      {groups.map((g) => (
        <div key={g.title} className={styles.navGroup}>
          <span className={styles.navTitle}>{g.title}</span>
          {g.items.map((n) => {
            const active = pathname.startsWith(n.href);
            return (
              <NextLink key={n.href} href={n.href} className={styles.navItem} data-active={active} aria-current={active ? "page" : undefined}>
                <n.icon size={18} className={styles.navIcon} aria-hidden />
                <span className={styles.navText}>
                  {n.label}
                  <small>{n.desc}</small>
                </span>
              </NextLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
