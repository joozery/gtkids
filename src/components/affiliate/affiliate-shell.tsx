"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Button, IconButton, Skeleton } from "@radix-ui/themes";
import { ExternalLink, Landmark, LayoutDashboard, Link2, LogOut, Menu, Radio, Receipt, X } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useAffiliateMe } from "./use-affiliate";
import styles from "./shell.module.css";

const NAV = [
  { href: "/affiliate", label: "ภาพรวม", icon: LayoutDashboard, exact: true },
  { href: "/affiliate/live", label: "ไลฟ์ขายของ", icon: Radio },
  { href: "/affiliate/links", label: "สร้างลิงก์ขาย", icon: Link2 },
  { href: "/affiliate/orders", label: "ออเดอร์และค่าคอม", icon: Receipt },
  { href: "/affiliate/settings", label: "บัญชีรับค่าคอม", icon: Landmark },
] as const;

/** โครงแดชบอร์ดนายหน้า: sidebar + header (มือถือเป็นลิ้นชักเลื่อนจากซ้าย) */
export function AffiliateShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useAffiliateMe();
  const [open, setOpen] = useState(false);
  const d = me.data;

  useEffect(() => {
    if (me.error instanceof ApiClientError && me.error.status === 401) router.replace("/affiliate/login");
  }, [me.error, router]);

  // ปิดลิ้นชักเมื่อเปลี่ยนหน้า
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ปิดเมนูมือถือตามการเปลี่ยนเส้นทาง
    setOpen(false);
  }, [pathname]);

  async function logout() {
    await api("/affiliate/logout", { body: {} }).catch(() => {});
    router.replace("/affiliate/login");
  }

  const isActive = (n: (typeof NAV)[number]) => ("exact" in n && n.exact ? pathname === n.href : pathname.startsWith(n.href));
  const current = NAV.find(isActive) ?? NAV[0];
  const initial = Array.from(d?.affiliate.name.trim() ?? "")[0]?.toUpperCase() ?? "?";

  return (
    <div className={styles.app}>
      {open && <button type="button" className={styles.scrim} aria-label="ปิดเมนู" onClick={() => setOpen(false)} />}
      <aside className={styles.side} data-open={open} aria-label="เมนูนายหน้า">
        <div className={styles.brand}>
          <span className={styles.logo}><Image src="/images/logo.png" alt="GT Kids" width={96} height={44} style={{ height: "auto" }} /></span>
          <small>พื้นที่นายหน้า</small>
          <IconButton variant="ghost" color="gray" className={styles.closeBtn} aria-label="ปิดเมนู" onClick={() => setOpen(false)}><X size={20} /></IconButton>
        </div>

        <nav className={styles.nav}>
          {NAV.map((n) => (
            <NextLink key={n.href} href={n.href} className={styles.navItem} data-active={isActive(n)} aria-current={isActive(n) ? "page" : undefined}>
              <n.icon size={18} aria-hidden /> {n.label}
            </NextLink>
          ))}
        </nav>

        <div className={styles.sideFoot}>
          <div className={styles.owed}>
            <small>ค่าคอมรอจ่าย</small>
            <b>{d ? formatPrice(d.stats.approved.amount) : "–"}</b>
          </div>
          <a href="/" target="_blank" rel="noopener noreferrer" className={styles.navItem}><ExternalLink size={18} aria-hidden /> ดูหน้าร้าน</a>
          <button type="button" className={styles.navItem} onClick={logout}><LogOut size={18} aria-hidden /> ออกจากระบบ</button>
        </div>
      </aside>

      <div className={styles.body}>
        <header className={styles.header}>
          <IconButton variant="ghost" color="gray" className={styles.menuBtn} aria-label="เปิดเมนู" onClick={() => setOpen(true)}><Menu size={22} /></IconButton>
          <h1 className={styles.title}>{current.label}</h1>
          <span className={styles.sp} />
          <Skeleton loading={!d}>
            <div className={styles.who}>
              <span className={styles.avatar}>{initial}</span>
              <span className={styles.whoText}>
                <b>{d?.affiliate.name ?? "นายหน้า"}</b>
                <small>รหัส {d?.affiliate.code ?? "—"}</small>
              </span>
            </div>
          </Skeleton>
          <Button variant="soft" color="gray" size="2" onClick={logout} className={styles.logoutBtn}><LogOut size={15} /> ออกจากระบบ</Button>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
