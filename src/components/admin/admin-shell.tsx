"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Badge, Box, DropdownMenu, Flex, IconButton, Switch, Text, Tooltip } from "@radix-ui/themes";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  LogOut,
  Menu,
  Package,
  ScanLine,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAdmin, type AdminUser } from "./use-admin";
import type { AdminSettings } from "./settings/types";
import styles from "./admin.module.css";

const nav = [
  { href: "/admin", label: "ภาพรวม / ยอดขาย", icon: BarChart3, exact: true },
  { href: "/admin/orders", label: "ออเดอร์", icon: ShoppingBag, badge: "review" as const },
  { href: "/admin/products", label: "สินค้า", icon: Package },
  { href: "/admin/stock", label: "สต็อก", icon: Boxes, badge: "low" as const },
  { href: "/admin/scan", label: "สแกน QR / SKU", icon: ScanLine },
  { href: "/admin/settings", label: "ตั้งค่าร้าน", icon: Settings },
  { href: "/admin/users", label: "ผู้ใช้งาน", icon: Users, ownerOnly: true },
];

type Counts = { statusCounts: Record<string, number>; lowStock: unknown[] };

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: me, error } = useAdmin<{ user: AdminUser }>("/me");
  const { data: counts } = useAdmin<Counts>(me ? "/dashboard?days=1" : null, { refreshInterval: 60_000 });
  const { data: settings, mutate } = useAdmin<{ settings: AdminSettings }>(me ? "/settings" : null);

  useEffect(() => {
    if (error) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [error, pathname, router]);

  if (!me) return <Box p="6"><Text color="gray">กำลังโหลด…</Text></Box>;

  const user = me.user;
  const badge = (b?: "review" | "low") =>
    b === "review" ? counts?.statusCounts.payment_review : b === "low" ? counts?.lowStock.length : undefined;
  const items = nav.filter((n) => !n.ownerOnly || user.role === "owner");
  const isActive = (n: (typeof nav)[number]) => (n.exact ? pathname === n.href : pathname.startsWith(n.href));
  const open = settings?.settings.storeOpen;

  async function toggleStore(next: boolean) {
    const res = await api<{ settings: AdminSettings }>("/admin/settings/store-open", { body: { open: next } });
    mutate(res, false);
  }

  async function logout() {
    await api("/admin/logout", { body: {} });
    router.replace("/admin/login");
  }

  const navLinks = items.map((n) => {
    const count = badge(n.badge);
    return (
      <NextLink key={n.href} href={n.href} className={styles.navItem} data-active={isActive(n)}>
        <n.icon size={18} aria-hidden />
        <span>{n.label}</span>
        {count ? (
          <Badge color={n.badge === "low" ? "red" : "blue"} radius="full" ml="auto">
            {count}
          </Badge>
        ) : null}
      </NextLink>
    );
  });

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <NextLink href="/admin" className={styles.brand}>GT Kids <span>หลังบ้าน</span></NextLink>
        <nav className={styles.nav}>{navLinks}</nav>
        <a href="/" target="_blank" rel="noopener noreferrer" className={styles.navItem}>
          <ExternalLink size={18} aria-hidden /> <span>ดูหน้าร้าน</span>
        </a>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <Flex align="center" gap="2">
            <Box className={styles.mobileOnly}>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger>
                  <IconButton variant="ghost" color="gray" aria-label="เมนู"><Menu size={20} /></IconButton>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content>
                  {items.map((n) => (
                    <DropdownMenu.Item key={n.href} asChild>
                      <NextLink href={n.href}>{n.label}{badge(n.badge) ? ` (${badge(n.badge)})` : ""}</NextLink>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Root>
            </Box>
            <Text weight="bold" className={`${styles.mobileOnly} brand-text`}>GT Kids</Text>
          </Flex>

          <Flex align="center" gap="4">
            {settings && (
              <Tooltip content={open ? "ลูกค้าสั่งซื้อได้ตามปกติ" : "ปิดรับคำสั่งซื้อ — หน้าร้านจะแจ้งว่าปิด"}>
                <Text as="label" size="2">
                  <Flex align="center" gap="2">
                    <Switch checked={open} onCheckedChange={toggleStore} color={open ? "green" : "red"} />
                    {open ? "ร้านเปิด" : "ร้านปิด"}
                  </Flex>
                </Text>
              </Tooltip>
            )}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger>
                <button type="button" className={styles.userBtn}>
                  {user.name} <Text size="1" color="gray">({user.role === "owner" ? "เจ้าของ" : "พนักงาน"})</Text>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content align="end">
                <DropdownMenu.Item onSelect={logout}>
                  <LogOut size={14} /> ออกจากระบบ
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          </Flex>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
