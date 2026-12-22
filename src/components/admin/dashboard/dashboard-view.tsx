"use client";

import NextLink from "next/link";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Badge, SegmentedControl, Skeleton } from "@radix-ui/themes";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  Clock,
  ImageOff,
  MessageCircle,
  Package,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Trophy,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusLabel, type OrderStatus } from "@/lib/types";
import { useAdmin, type AdminUser } from "../use-admin";
import { SalesChart, type ChartView } from "./sales-chart";
import styles from "./dashboard.module.css";

type Dashboard = {
  days: number;
  totals: {
    today: number;
    todayOrders: number;
    range: number;
    rangeOrders: number;
    last7: number;
    yesterday: number;
    prevRange: number;
    prevRangeOrders: number;
  };
  daily: { date: string; total: number; orders: number }[];
  statusCounts: Partial<Record<OrderStatus, number>>;
  topProducts: { slug: string; name: string; image: string | null; qty: number; revenue: number }[];
  lowStock: {
    sku: string;
    productId: string;
    name: string;
    image: string | null;
    color: string;
    pattern?: string;
    size: string;
    stock: number;
    lowStock: number;
  }[];
  recentOrders: {
    orderNo: string;
    customer: string;
    items: number;
    image: string | null;
    total: number;
    status: OrderStatus;
    createdAt: string;
  }[];
};

const RANGES = ["7", "30", "90"] as const;

export function DashboardView() {
  const [days, setDays] = useState<string>("30");
  const [chartView, setChartView] = useState<ChartView>("chart");
  const { data } = useAdmin<Dashboard>(`/dashboard?days=${days}`, { refreshInterval: 60_000, keepPreviousData: true });
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data: chats } = useAdmin<{ unreadCount: number }>("/chats/unread", { refreshInterval: 15_000 });

  const t = data?.totals;
  const sc = data?.statusCounts ?? {};
  const avg = t && t.rangeOrders > 0 ? t.range / t.rangeOrders : 0;
  const prevAvg = t && t.prevRangeOrders > 0 ? t.prevRange / t.prevRangeOrders : 0;

  return (
    <div className={styles.page}>
      <Hero name={me?.user.name || me?.user.username} days={days} onDays={setDays} />

      <section className={styles.kpis} aria-label="ตัวเลขสำคัญ">
        <Kpi
          icon={Wallet}
          tone="brand"
          label={`ยอดขาย ${days} วัน`}
          value={t && formatPrice(t.range)}
          delta={t && change(t.range, t.prevRange)}
          hint={`เทียบ ${days} วันก่อนหน้า`}
        />
        <Kpi
          icon={ShoppingBag}
          tone="indigo"
          label="ออเดอร์ที่ชำระแล้ว"
          value={t && t.rangeOrders.toLocaleString("th-TH")}
          delta={t && change(t.rangeOrders, t.prevRangeOrders)}
          hint={`เทียบ ${days} วันก่อนหน้า`}
        />
        <Kpi
          icon={TrendingUp}
          tone="green"
          label="เฉลี่ยต่อออเดอร์"
          value={t && formatPrice(Math.round(avg))}
          delta={t && change(avg, prevAvg)}
          hint={`เทียบ ${days} วันก่อนหน้า`}
        />
        <Kpi
          icon={Banknote}
          tone="amber"
          label="ยอดขายวันนี้"
          value={t && formatPrice(t.today)}
          delta={t && change(t.today, t.yesterday)}
          hint={t ? `${t.todayOrders} ออเดอร์ · เทียบเมื่อวาน` : "เทียบเมื่อวาน"}
        />
      </section>

      <section className={styles.card} aria-labelledby="todo-title">
        <header className={styles.cardHead}>
          <h2 id="todo-title" className={styles.cardTitle}>งานที่ต้องทำ</h2>
          <NextLink href="/admin/orders" className={styles.more}>ออเดอร์ทั้งหมด <ArrowRight size={14} /></NextLink>
        </header>
        <div className={styles.pipeline}>
          <Step icon={Clock} label="รอชำระเงิน" hint="สต็อกถูกจองไว้" count={data && (sc.pending_payment ?? 0)} href="/admin/orders?status=pending_payment" tone="amber" />
          <Step icon={ReceiptText} label="ตรวจสลิป" hint="ลูกค้าแนบสลิปแล้ว" count={data && (sc.payment_review ?? 0)} href="/admin/orders?status=payment_review" tone="blue" urgent />
          <Step icon={Package} label="รอแพ็ค" hint="ชำระเงินแล้ว" count={data && (sc.paid ?? 0)} href="/admin/orders?status=paid" tone="green" urgent />
          <Step icon={PackageCheck} label="กำลังแพ็ค" hint="รอส่งพัสดุ" count={data && (sc.packing ?? 0)} href="/admin/orders?status=packing" tone="indigo" urgent />
          <Step icon={MessageCircle} label="แชทยังไม่อ่าน" hint="LINE · Facebook · IG" count={chats?.unreadCount} href="/admin/chats" tone="green" urgent />
        </div>
      </section>

      <div className={styles.split}>
        <section className={styles.card} aria-labelledby="sales-title">
          <header className={styles.cardHead}>
            <div>
              <h2 id="sales-title" className={styles.cardTitle}>ยอดขายรายวัน</h2>
              <p className={styles.cardSub}>นับเฉพาะออเดอร์ที่ชำระเงินแล้ว</p>
            </div>
            <SegmentedControl.Root value={chartView} onValueChange={(v) => setChartView(v as ChartView)} size="1" aria-label="รูปแบบการแสดงผล">
              <SegmentedControl.Item value="chart">กราฟ</SegmentedControl.Item>
              <SegmentedControl.Item value="table">ตาราง</SegmentedControl.Item>
            </SegmentedControl.Root>
          </header>
          {data ? <SalesChart daily={data.daily} days={data.days} view={chartView} /> : <Skeleton height="320px" />}
        </section>

        <section className={styles.card} aria-labelledby="low-title">
          <header className={styles.cardHead}>
            <h2 id="low-title" className={styles.cardTitle}>
              <AlertTriangle size={16} className={styles.warnIcon} aria-hidden />
              สินค้าใกล้หมด
              {data && data.lowStock.length > 0 && <Badge color="red" radius="full">{data.lowStock.length}</Badge>}
            </h2>
            {data && data.lowStock.length > 0 && (
              <NextLink href="/admin/stock?low=1" className={styles.more}>ดูทั้งหมด <ArrowRight size={14} /></NextLink>
            )}
          </header>
          {!data && <ListSkeleton />}
          {data?.lowStock.length === 0 && <Empty text="สต็อกเพียงพอทุกรายการ" />}
          <ul className={styles.list}>
            {data?.lowStock.slice(0, 6).map((v) => (
              <li key={v.sku}>
                <NextLink href={`/admin/products/${v.productId}`} className={styles.row}>
                  <Thumb src={v.image} />
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{v.name}</span>
                    <span className={styles.rowSub}>{v.color}{v.pattern ? ` · ${v.pattern}` : ""} · {v.size}</span>
                    <span className={styles.meter} aria-hidden>
                      <span style={{ width: `${Math.min(100, (Math.max(0, v.stock) / Math.max(1, v.lowStock)) * 100)}%` }} data-out={v.stock <= 0 || undefined} />
                    </span>
                  </span>
                  <Badge color={v.stock <= 0 ? "red" : "amber"} variant="soft">{v.stock <= 0 ? "หมด" : `เหลือ ${v.stock}`}</Badge>
                </NextLink>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className={styles.split}>
        <section className={styles.card} aria-labelledby="recent-title">
          <header className={styles.cardHead}>
            <h2 id="recent-title" className={styles.cardTitle}>ออเดอร์ล่าสุด</h2>
            <NextLink href="/admin/orders" className={styles.more}>ดูทั้งหมด <ArrowRight size={14} /></NextLink>
          </header>
          {!data && <ListSkeleton />}
          {data?.recentOrders.length === 0 && <Empty text="ยังไม่มีออเดอร์" />}
          <ul className={styles.list}>
            {data?.recentOrders.map((o) => (
              <li key={o.orderNo}>
                <NextLink href={`/admin/orders/${o.orderNo}`} className={styles.row}>
                  <Thumb src={o.image} />
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{o.customer}</span>
                    <span className={styles.rowSub}>{o.orderNo} · {o.items} ชิ้น · {orderTime(o.createdAt)}</span>
                  </span>
                  <span className={styles.rowEnd}>
                    <span className={styles.amount}>{formatPrice(o.total)}</span>
                    <Badge color={orderStatusColor[o.status]} variant="soft" size="1">{orderStatusLabel[o.status]}</Badge>
                  </span>
                  <ChevronRight size={16} className={styles.chev} aria-hidden />
                </NextLink>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.card} aria-labelledby="top-title">
          <header className={styles.cardHead}>
            <h2 id="top-title" className={styles.cardTitle}>
              <Trophy size={16} className={styles.trophy} aria-hidden />
              สินค้าขายดี
            </h2>
            <span className={styles.cardSub}>{days} วันล่าสุด</span>
          </header>
          {!data && <ListSkeleton />}
          {data?.topProducts.length === 0 && <Empty text="ยังไม่มียอดขายในช่วงนี้" />}
          <ol className={styles.list}>
            {data?.topProducts.map((p, i) => (
              <li key={p.slug}>
                <NextLink href={`/admin/products/${p.slug}`} className={styles.row}>
                  <span className={styles.rank} data-rank={i + 1}>{i + 1}</span>
                  <Thumb src={p.image} />
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{p.name}</span>
                    <span className={styles.meter} aria-hidden>
                      <span style={{ width: `${(p.qty / Math.max(1, data.topProducts[0].qty)) * 100}%` }} />
                    </span>
                  </span>
                  <span className={styles.rowEnd}>
                    <span className={styles.amount}>{p.qty} ชิ้น</span>
                    <span className={styles.rowSub}>{formatPrice(p.revenue)}</span>
                  </span>
                </NextLink>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

/* ── ส่วนประกอบ ─────────────────────────── */

const noopSubscribe = () => () => {};
const clockSnapshot = () => {
  const now = new Date();
  const date = now.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Bangkok" });
  const hour = Number(now.toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Bangkok" }));
  return `${hour}|${date}`;
};

function Hero({ name, days, onDays }: { name?: string; days: string; onDays: (v: string) => void }) {
  // อ่านเวลาฝั่งเบราว์เซอร์เท่านั้น หน้าที่ prerender ไว้จะได้ไม่ผูกกับเวลาตอน build
  const clock = useSyncExternalStore(noopSubscribe, clockSnapshot, () => null);
  const [hour, date] = clock ? clock.split("|") : [null, null];
  const h = Number(hour);
  const greet = hour === null ? "สวัสดี" : h < 12 ? "สวัสดีตอนเช้า" : h < 17 ? "สวัสดีตอนบ่าย" : "สวัสดีตอนเย็น";

  return (
    <header className={styles.hero}>
      <div>
        <p className={styles.heroDate}>{date ?? "\u00a0"}</p>
        <h1 className={styles.heroTitle}>{greet}{name ? ` คุณ${name}` : ""} 👋</h1>
        <p className={styles.heroSub}>ภาพรวมร้านและงานที่รอคุณอยู่</p>
      </div>
      <SegmentedControl.Root value={days} onValueChange={onDays} size="2" aria-label="ช่วงเวลา">
        {RANGES.map((r) => (
          <SegmentedControl.Item key={r} value={r}>{r} วัน</SegmentedControl.Item>
        ))}
      </SegmentedControl.Root>
    </header>
  );
}

type Tone = "brand" | "indigo" | "green" | "amber" | "blue";

function Kpi({ icon: Icon, tone, label, value, delta, hint }: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value?: string;
  delta?: number | null;
  hint: string;
}) {
  return (
    <div className={styles.kpi} data-tone={tone}>
      <div className={styles.kpiTop}>
        <span className={styles.kpiLabel}>{label}</span>
        <span className={styles.kpiIcon}><Icon size={18} aria-hidden /></span>
      </div>
      <Skeleton loading={value === undefined}>
        <span className={styles.kpiValue}>{value ?? "฿0"}</span>
      </Skeleton>
      <div className={styles.kpiFoot}>
        {delta !== undefined && delta !== null && <Delta value={delta} />}
        <span>{hint}</span>
      </div>
    </div>
  );
}

function Delta({ value }: { value: number }) {
  const dir = value > 0.5 ? "up" : value < -0.5 ? "down" : "flat";
  const Icon = dir === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={styles.delta} data-dir={dir}>
      {dir !== "flat" && <Icon size={13} aria-hidden />}
      {dir === "flat" ? "เท่าเดิม" : `${Math.abs(value) >= 100 ? Math.round(Math.abs(value)) : Math.abs(value).toFixed(1)}%`}
    </span>
  );
}

function Step({ icon: Icon, label, hint, count, href, tone, urgent }: {
  icon: LucideIcon;
  label: string;
  hint: string;
  count?: number;
  href: string;
  tone: Tone;
  urgent?: boolean;
}) {
  const active = !!count && count > 0;
  return (
    <NextLink href={href} className={styles.step} data-tone={tone} data-active={(active && urgent) || undefined}>
      <span className={styles.stepIcon}><Icon size={18} aria-hidden /></span>
      <span className={styles.stepBody}>
        <span className={styles.stepLabel}>{label}</span>
        <span className={styles.stepHint}>{hint}</span>
      </span>
      <Skeleton loading={count === undefined}>
        <span className={styles.stepCount}>{count ?? 0}</span>
      </Skeleton>
    </NextLink>
  );
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className={styles.thumb}>
      {src ? <Image src={src} alt="" fill sizes="40px" className={styles.thumbImg} /> : <ImageOff size={16} aria-hidden />}
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return <p className={styles.empty}>{text}</p>;
}

function ListSkeleton() {
  return (
    <div className={styles.list}>
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} height="44px" />)}
    </div>
  );
}

/** % เปลี่ยนแปลง; null ถ้าช่วงก่อนหน้าเป็น 0 (เทียบไม่ได้) */
function change(cur: number, prev: number): number | null {
  if (prev <= 0) return null;
  return ((cur - prev) / prev) * 100;
}

const orderTime = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
