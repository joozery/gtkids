"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog, VisuallyHidden } from "radix-ui";
import {
  Badge,
  IconButton,
  Spinner,
  Switch,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  ScanLine,
  Settings,
  ShoppingBag,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAdmin, type AdminUser } from "./use-admin";
import styles from "./admin.module.css";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badge?: "review" | "low" | "chat";
  ownerOnly?: boolean;
};

const groups: { title: string; items: NavItem[] }[] = [
  {
    title: "ภาพรวม",
    items: [
      {
        href: "/admin",
        label: "แดชบอร์ด / ยอดขาย",
        icon: BarChart3,
        exact: true,
      },
    ],
  },
  {
    title: "การขาย",
    items: [
      {
        href: "/admin/orders",
        label: "ออเดอร์",
        icon: ShoppingBag,
        badge: "review",
      },
      {
        href: "/admin/chats",
        label: "แชทลูกค้า",
        icon: MessageCircle,
        badge: "chat",
      },
    ],
  },
  {
    title: "สินค้า",
    items: [
      { href: "/admin/products", label: "สินค้า", icon: Package },
      { href: "/admin/stock", label: "สต็อก", icon: Boxes, badge: "low" },
      { href: "/admin/scan", label: "สแกน QR / SKU", icon: ScanLine },
    ],
  },
  {
    title: "ระบบ",
    items: [
      { href: "/admin/settings", label: "ตั้งค่า", icon: Settings },
      { href: "/admin/users", label: "ผู้ใช้งาน", icon: Users, ownerOnly: true },
    ],
  },
];

type StoreState = { storeOpen: boolean; status: { open: boolean; message: string } };
type Counts = { statusCounts: Record<string, number>; lowStock: unknown[] };

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  // ให้ลิ้นชักเมนู render อยู่ใต้ Radix Theme (ไม่งั้นสวิตช์/แบดจ์ไม่มีสไตล์)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);
  const { data: me, error } = useAdmin<{ user: AdminUser }>("/me");
  const { data: counts } = useAdmin<Counts>(me ? "/dashboard?days=1" : null, {
    refreshInterval: 60_000,
  });
  const { data: chats } = useAdmin<{ unreadCount: number }>(me ? "/chats/unread" : null, {
    refreshInterval: 15_000,
  });
  const { data: storeState, mutate } = useAdmin<StoreState>(
    me ? "/settings/status" : null,
    { refreshInterval: 60_000 },
  );

  useEffect(() => {
    if (error)
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [error, pathname, router]);

  // ปิดลิ้นชักเมนูเมื่อเปลี่ยนหน้า
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the mobile drawer on navigation
    setDrawer(false);
  }, [pathname]);

  // ต้อง render {children} เสมอ (Next.js ตรวจ instant navigation) — ระหว่างรอข้อมูลผู้ใช้ให้แสดงโครงไว้ก่อน
  const user = me?.user;
  const open = storeState?.storeOpen;
  const badgeCount = (b?: NavItem["badge"]) =>
    b === "review"
      ? counts?.statusCounts.payment_review
      : b === "low"
        ? counts?.lowStock.length
        : b === "chat"
          ? chats?.unreadCount
          : undefined;
  const isActive = (n: NavItem) =>
    n.exact ? pathname === n.href : pathname.startsWith(n.href);

  async function toggleStore(next: boolean) {
    const res = await api<StoreState>(
      "/admin/settings/store-open",
      { body: { open: next } },
    );
    mutate(res, false);
  }

  async function logout() {
    await api("/admin/logout", { body: {} });
    router.replace("/admin/login");
  }

  const sidebar = (
    <div className={styles.sidebarInner}>
      <NextLink href="/admin" className={styles.brand}>
        <span className={styles.brandMark}>GT</span>
        <span className={styles.brandText}>
          GT Kids
          <small>หลังบ้านร้านค้า</small>
        </span>
      </NextLink>

      {storeState && (
        <Tooltip
          content={open ? "ลูกค้าสั่งซื้อได้ตามปกติ" : "ปิดรับคำสั่งซื้อ — หน้าร้านแสดงว่าร้านปิด"}
          side="right"
        >
          <label className={styles.storeToggle} data-open={open}>
            <span className={styles.storeDot} aria-hidden />
            <span className={styles.storeLabel}>
              {open ? "ร้านเปิดรับออเดอร์" : "ร้านปิดอยู่"}
            </span>
            <Switch
              size="1"
              checked={open}
              onCheckedChange={toggleStore}
              color={open ? "green" : "red"}
            />
          </label>
        </Tooltip>
      )}

      <nav className={styles.nav} aria-label="เมนูหลังบ้าน">
        {groups.map((g) => {
          const items = g.items.filter(
            (n) => !n.ownerOnly || user?.role === "owner",
          );
          if (!items.length) return null;
          return (
            <div key={g.title} className={styles.navGroup}>
              <span className={styles.navTitle}>{g.title}</span>
              {items.map((n) => {
                const count = badgeCount(n.badge);
                return (
                  <NextLink
                    key={n.href}
                    href={n.href}
                    className={styles.navItem}
                    data-active={isActive(n)}
                    aria-current={isActive(n) ? "page" : undefined}
                  >
                    <n.icon size={18} aria-hidden />
                    <span>{n.label}</span>
                    {count ? (
                      <Badge
                        color={n.badge === "low" ? "red" : n.badge === "chat" ? "green" : "amber"}
                        variant="solid"
                        radius="full"
                        ml="auto"
                        size="1"
                      >
                        {count}
                      </Badge>
                    ) : null}
                  </NextLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className={styles.sidebarFoot}>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.navItem}
        >
          <ExternalLink size={18} aria-hidden /> <span>ดูหน้าร้าน</span>
        </a>
        {user ? (
          <div className={styles.userCard}>
            <span className={styles.avatar} aria-hidden>
              {initial(user.name)}
            </span>
            <span className={styles.userText}>
              <Text size="2" weight="medium" truncate>
                {user.name}
              </Text>
              <small>{user.role === "owner" ? "เจ้าของร้าน" : "พนักงาน"}</small>
            </span>
            <Tooltip content="ออกจากระบบ">
              <IconButton
                variant="ghost"
                color="gray"
                size="2"
                onClick={logout}
                aria-label="ออกจากระบบ"
                className={styles.logout}
              >
                <LogOut size={16} />
              </IconButton>
            </Tooltip>
          </div>
        ) : (
          <div className={styles.userCard} aria-busy>
            <Spinner size="2" />
            <small className={styles.userText}>กำลังโหลด…</small>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.shell} ref={setPortalEl}>
      <aside className={styles.sidebar}>{sidebar}</aside>

      {/* มือถือ/แท็บเล็ต: แถบบน + ลิ้นชักเมนู */}
      <header className={styles.topbar}>
        <Dialog.Root open={drawer} onOpenChange={setDrawer}>
          <Dialog.Trigger asChild>
            <IconButton variant="ghost" color="gray" aria-label="เปิดเมนู">
              <Menu size={22} />
            </IconButton>
          </Dialog.Trigger>
          <Dialog.Portal container={portalEl}>
            <Dialog.Overlay className={styles.drawerOverlay} />
            <Dialog.Content className={styles.drawer}>
              <VisuallyHidden.Root>
                <Dialog.Title>เมนูหลังบ้าน</Dialog.Title>
              </VisuallyHidden.Root>
              <Dialog.Close asChild>
                <IconButton
                  variant="ghost"
                  className={styles.drawerClose}
                  aria-label="ปิดเมนู"
                >
                  <X size={20} />
                </IconButton>
              </Dialog.Close>
              {sidebar}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <NextLink href="/admin" className={styles.topBrand}>
          GT Kids <small>หลังบ้าน</small>
        </NextLink>
        {storeState && (
          <span className={styles.topStatus} data-open={open}>
            <span className={styles.storeDot} aria-hidden />{" "}
            {open ? "เปิด" : "ปิด"}
          </span>
        )}
      </header>

      <main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}

/** ตัวอักษรแรกของชื่อ — ข้ามสระหน้า (เ แ โ ใ ไ) ของภาษาไทย */
function initial(name: string) {
  return (
    name
      .trim()
      .replace(/^[เแโใไ]/, "")
      .slice(0, 1)
      .toUpperCase() || "?"
  );
}
