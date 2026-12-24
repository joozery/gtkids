"use client";

import Image from "next/image";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog, VisuallyHidden } from "radix-ui";
import { Badge, DropdownMenu, IconButton, Spinner, Switch, Tooltip } from "@radix-ui/themes";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  PanelLeftClose,
  Handshake,
  Radio,
  HelpCircle,
  LayoutTemplate,
  PanelLeftOpen,
  Ruler,
  ReceiptText,
  ScanLine,
  Settings,
  ShoppingBag,
  Tags,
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
  { title: "ภาพรวม", items: [{ href: "/admin", label: "แดชบอร์ด / ยอดขาย", icon: BarChart3, exact: true }] },
  {
    title: "การขาย",
    items: [
      { href: "/admin/orders", label: "ออเดอร์", icon: ShoppingBag, badge: "review" },
      { href: "/admin/chats", label: "แชทลูกค้า", icon: MessageCircle, badge: "chat" },
    ],
  },
  {
    title: "สินค้า",
    items: [
      { href: "/admin/products", label: "สินค้า", icon: Package },
      { href: "/admin/categories", label: "หมวดหมู่", icon: Tags },
      { href: "/admin/stock", label: "สต็อก", icon: Boxes, badge: "low" },
      { href: "/admin/scan", label: "สแกน QR / SKU", icon: ScanLine },
    ],
  },
  {
    title: "หน้าร้าน",
    items: [
      { href: "/admin/storefront", label: "ปรับแต่งหน้าร้าน", icon: LayoutTemplate },
      { href: "/admin/sizes", label: "ตารางไซส์", icon: Ruler },
      { href: "/admin/faq", label: "คำถามที่พบบ่อย", icon: HelpCircle },
    ],
  },
  {
    title: "การตลาด",
    items: [
      { href: "/admin/lives", label: "ไลฟ์ขายของ", icon: Radio },
      { href: "/admin/affiliates", label: "นายหน้า", icon: Handshake },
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

/* ── สถานะย่อ/ขยายเมนู (จำไว้ในเครื่อง) ───────────────────── */
const COLLAPSE_KEY = "gtkids-admin-sidebar-collapsed";
const listeners = new Set<() => void>();
const collapseStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => e.key === COLLAPSE_KEY && fn();
    window.addEventListener("storage", onStorage); // sync ระหว่างแท็บ
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  },
  get: () => localStorage.getItem(COLLAPSE_KEY) === "1",
  set(v: boolean) {
    localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
    listeners.forEach((fn) => fn());
  },
};

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [animate, setAnimate] = useState(false);
  // ให้ลิ้นชักเมนู render อยู่ใต้ Radix Theme (ไม่งั้นสวิตช์/แบดจ์ไม่มีสไตล์)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);
  const collapsed = useSyncExternalStore(collapseStore.subscribe, collapseStore.get, () => false);

  const { data: me, error } = useAdmin<{ user: AdminUser }>("/me");
  const { data: counts } = useAdmin<Counts>(me ? "/dashboard?days=1" : null, { refreshInterval: 60_000 });
  const { data: chats } = useAdmin<{ unreadCount: number }>(me ? "/chats/unread" : null, { refreshInterval: 15_000 });
  const { data: storeState, mutate } = useAdmin<StoreState>(me ? "/settings/status" : null, { refreshInterval: 60_000 });

  useEffect(() => {
    if (error) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [error, pathname, router]);

  // ปิดลิ้นชักเมนูเมื่อเปลี่ยนหน้า
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the mobile drawer on navigation
    setDrawer(false);
  }, [pathname]);

  // เปิดแอนิเมชันหลังโหลดเสร็จ — กันเมนูยุบ/ขยายวูบตอนเปิดหน้า
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // ⌘B / Ctrl+B ย่อ-ขยายเมนู
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "b" && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        collapseStore.set(!collapseStore.get());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ต้อง render {children} เสมอ (Next.js ตรวจ instant navigation) — ระหว่างรอข้อมูลผู้ใช้ให้แสดงโครงไว้ก่อน
  const user = me?.user;
  const open = storeState?.storeOpen;
  const reviewCount = counts?.statusCounts.payment_review ?? 0;
  const chatCount = chats?.unreadCount ?? 0;
  const badgeCount = (b?: NavItem["badge"]) =>
    b === "review" ? reviewCount : b === "low" ? counts?.lowStock.length : b === "chat" ? chatCount : undefined;
  const isActive = (n: NavItem) => (n.exact ? pathname === n.href : pathname.startsWith(n.href));

  // breadcrumb: กลุ่ม › หน้า
  const current = groups.flatMap((g) => g.items.map((n) => ({ ...n, group: g.title }))).find(isActive);

  async function toggleStore(next: boolean) {
    const res = await api<StoreState>("/admin/settings/store-open", { body: { open: next } });
    mutate(res, false);
  }

  async function logout() {
    await api("/admin/logout", { body: {} });
    router.replace("/admin/login");
  }

  const shortcut = isMac() ? "⌘B" : "Ctrl+B";

  /** เนื้อหาเมนู — ใช้ทั้ง sidebar (ย่อได้) และลิ้นชักบนมือถือ (เต็มเสมอ) */
  const sidebar = (mini: boolean) => (
    <div className={styles.sidebarInner} data-mini={mini}>
      <NextLink href="/admin" className={styles.brand} aria-label="GT Kids หลังบ้าน">
        <span className={styles.brandMark}>GT</span>
        <span className={styles.brandText}>
          <span className={styles.brandLogo}>
            <Image src="/images/logo.png" alt="GT Kids" width={210} height={98} priority />
          </span>
          <small>หลังบ้านร้านค้า</small>
        </span>
      </NextLink>

      {storeState && (
        <Tooltip content={open ? "ร้านเปิดรับออเดอร์ — ลูกค้าสั่งซื้อได้ตามปกติ" : "ร้านปิดอยู่ — หน้าร้านแสดงว่าร้านปิด"} side="right">
          <label className={styles.storeToggle} data-open={open}>
            <span className={styles.storeDot} aria-hidden />
            <span className={styles.storeLabel}>{open ? "ร้านเปิดรับออเดอร์" : "ร้านปิดอยู่"}</span>
            <Switch size="1" checked={open} onCheckedChange={toggleStore} color={open ? "green" : "red"} aria-label="เปิด/ปิดรับออเดอร์" />
          </label>
        </Tooltip>
      )}

      <nav className={styles.nav} aria-label="เมนูหลังบ้าน">
        {groups.map((g) => {
          const items = g.items.filter((n) => !n.ownerOnly || user?.role === "owner");
          if (!items.length) return null;
          return (
            <div key={g.title} className={styles.navGroup}>
              <span className={styles.navTitle}>{g.title}</span>
              {items.map((n) => {
                const count = badgeCount(n.badge);
                const link = (
                  <NextLink
                    key={n.href}
                    href={n.href}
                    className={styles.navItem}
                    data-active={isActive(n)}
                    aria-current={isActive(n) ? "page" : undefined}
                    aria-label={mini ? `${n.label}${count ? ` (${count})` : ""}` : undefined}
                  >
                    <n.icon size={18} aria-hidden className={styles.navIcon} />
                    <span className={styles.navLabel}>{n.label}</span>
                    {count ? (
                      <Badge
                        className={styles.navBadge}
                        color={n.badge === "low" ? "red" : n.badge === "chat" ? "green" : "amber"}
                        variant="solid"
                        radius="full"
                        size="1"
                      >
                        {count > 99 ? "99+" : count}
                      </Badge>
                    ) : null}
                  </NextLink>
                );
                return mini ? (
                  <Tooltip key={n.href} content={`${n.label}${count ? ` · ${count}` : ""}`} side="right">
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className={styles.sidebarFoot}>
        <Tooltip content="เปิดหน้าร้านในแท็บใหม่" side="right">
          <a href="/" target="_blank" rel="noopener noreferrer" className={styles.navItem}>
            <ExternalLink size={18} aria-hidden className={styles.navIcon} />
            <span className={styles.navLabel}>ดูหน้าร้าน</span>
          </a>
        </Tooltip>
      </div>
    </div>
  );

  const headerIcon = (href: string, label: string, Icon: LucideIcon, count: number, tone: "green" | "amber") => (
    <Tooltip content={count ? `${label} · ${count}` : label}>
      <NextLink href={href} className={styles.headerIcon} aria-label={count ? `${label} (${count})` : label}>
        <Icon size={19} />
        {count > 0 && <span className={styles.headerBadge} data-tone={tone}>{count > 99 ? "99+" : count}</span>}
      </NextLink>
    </Tooltip>
  );

  return (
    <div className={styles.shell} ref={setPortalEl} data-collapsed={collapsed} data-animate={animate}>
      <aside className={styles.sidebar}>{sidebar(collapsed)}</aside>

      <div className={styles.main}>
        <header className={styles.header}>
          {/* มือถือ/แท็บเล็ต: ลิ้นชักเมนู */}
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger asChild>
              <IconButton variant="ghost" color="gray" className={styles.menuBtn} aria-label="เปิดเมนู">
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
                  <IconButton variant="ghost" className={styles.drawerClose} aria-label="ปิดเมนู">
                    <X size={20} />
                  </IconButton>
                </Dialog.Close>
                {sidebar(false)}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          {/* เดสก์ท็อป: ย่อ/ขยาย sidebar */}
          <Tooltip content={`${collapsed ? "ขยายเมนู" : "ย่อเมนู"} (${shortcut})`}>
            <IconButton
              variant="ghost"
              color="gray"
              className={styles.collapseBtn}
              onClick={() => collapseStore.set(!collapsed)}
              aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"}
              aria-expanded={!collapsed}
            >
              {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            </IconButton>
          </Tooltip>

          <NextLink href="/admin" className={styles.topBrand}>
            GT Kids <small>หลังบ้าน</small>
          </NextLink>

          <nav className={styles.crumbs} aria-label="ตำแหน่งปัจจุบัน">
            {current && (
              <>
                {current.group !== current.label && (
                  <>
                    <span>{current.group}</span>
                    <ChevronRight size={14} aria-hidden />
                  </>
                )}
                <NextLink href={current.href} aria-current="page">
                  {current.label}
                </NextLink>
              </>
            )}
          </nav>

          <div className={styles.headerRight}>
            {storeState && (
              <Tooltip content={open ? "ลูกค้าสั่งซื้อได้ — เปลี่ยนได้ที่เมนูซ้าย" : storeState.status.message || "ร้านปิดรับออเดอร์อยู่"}>
                <span className={styles.storePill} data-open={open}>
                  <span className={styles.storeDot} aria-hidden />
                  {open ? "เปิดรับออเดอร์" : "ร้านปิด"}
                </span>
              </Tooltip>
            )}
            {headerIcon("/admin/orders?status=payment_review", "สลิปรอตรวจ", ReceiptText, reviewCount, "amber")}
            {headerIcon("/admin/chats", "แชทยังไม่อ่าน", MessageCircle, chatCount, "green")}

            <span className={styles.headerDivider} aria-hidden />

            {user ? (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger>
                  <button type="button" className={styles.userBtn} aria-label={`บัญชี ${user.name}`}>
                    <span className={styles.avatar} aria-hidden>{initial(user.name)}</span>
                    <span className={styles.userText}>
                      <span>{user.name}</span>
                      <small>{user.role === "owner" ? "เจ้าของร้าน" : "พนักงาน"}</small>
                    </span>
                    <ChevronDown size={15} className={styles.userChevron} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="end" sideOffset={6}>
                  <DropdownMenu.Label>@{user.username}</DropdownMenu.Label>
                  <DropdownMenu.Item asChild>
                    <a href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> ดูหน้าร้าน</a>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <NextLink href="/admin/settings"><Settings size={14} /> ตั้งค่าร้าน</NextLink>
                  </DropdownMenu.Item>
                  {user.role === "owner" && (
                    <DropdownMenu.Item asChild>
                      <NextLink href="/admin/users"><Users size={14} /> ผู้ใช้งาน</NextLink>
                    </DropdownMenu.Item>
                  )}
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item color="red" onSelect={logout}>
                    <LogOut size={14} /> ออกจากระบบ
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Root>
            ) : (
              <Spinner size="2" />
            )}
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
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
