import { Hono } from "hono";
import { cols } from "../../db";
import type { AdminEnv } from "../../services/auth";
import { maybeExpireOrders } from "../../services/orders";
import { TIMEZONE } from "../../services/time";
import type { OrderStatus } from "@/lib/types";

export const dashboardRoutes = new Hono<AdminEnv>();

/** สถานะที่นับเป็นยอดขาย (ชำระเงินแล้ว) */
export const SOLD: OrderStatus[] = ["paid", "packing", "shipped", "delivered"];

dashboardRoutes.get("/", async (c) => {
  await maybeExpireOrders();
  const days = Math.min(365, Math.max(1, Number(c.req.query("days")) || 30));
  const since = new Date(Date.now() - days * 86_400_000);
  const prevSince = new Date(since.getTime() - days * 86_400_000);
  const { orders, variants, products } = await cols();

  const [daily, statusCounts, top, low, recent, prev] = await Promise.all([
    orders
      .aggregate<{ _id: string; total: number; orders: number }>([
        { $match: { status: { $in: SOLD }, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIMEZONE } },
            total: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    orders.aggregate<{ _id: OrderStatus; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    orders
      .aggregate<{ _id: string; name: string; image?: string; qty: number; revenue: number }>([
        { $match: { status: { $in: SOLD }, createdAt: { $gte: since } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productSlug",
            name: { $first: "$items.name" },
            image: { $first: "$items.image" },
            qty: { $sum: "$items.qty" },
            revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } },
          },
        },
        { $sort: { qty: -1, revenue: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
    variants
      .find({ active: true, $expr: { $lte: ["$stock", "$lowStock"] } })
      .sort({ stock: 1 })
      .limit(20)
      .toArray(),
    orders
      .find({}, { projection: { accessToken: 0, history: 0 } })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray(),
    // ช่วงก่อนหน้าที่ยาวเท่ากัน ไว้เทียบ % เพิ่ม/ลด
    orders
      .aggregate<{ total: number; orders: number }>([
        { $match: { status: { $in: SOLD }, createdAt: { $gte: prevSince, $lt: since } } },
        { $group: { _id: null, total: { $sum: "$total" }, orders: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const lowProducts = new Map(
    (await products.find({ _id: { $in: low.map((v) => v.productId) } }, { projection: { name: 1, images: 1 } }).toArray()).map((p) => [p._id, p]),
  );

  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE });
  const todayKey = dayKey.format(new Date());
  const yesterdayKey = dayKey.format(new Date(Date.now() - 86_400_000));
  const sum = (from: number) => daily.slice(-from).reduce((n, d) => n + d.total, 0);
  return c.json({
    days,
    totals: {
      today: daily.find((d) => d._id === todayKey)?.total ?? 0,
      todayOrders: daily.find((d) => d._id === todayKey)?.orders ?? 0,
      range: daily.reduce((n, d) => n + d.total, 0),
      rangeOrders: daily.reduce((n, d) => n + d.orders, 0),
      last7: sum(7),
      yesterday: daily.find((d) => d._id === yesterdayKey)?.total ?? 0,
      prevRange: prev[0]?.total ?? 0,
      prevRangeOrders: prev[0]?.orders ?? 0,
    },
    daily: daily.map((d) => ({ date: d._id, total: d.total, orders: d.orders })),
    statusCounts: Object.fromEntries(statusCounts.map((s) => [s._id, s.count])),
    topProducts: top.map((t) => ({ slug: t._id, name: t.name, image: t.image ?? null, qty: t.qty, revenue: t.revenue })),
    lowStock: low.map((v) => ({
      sku: v._id,
      productId: v.productId,
      name: lowProducts.get(v.productId)?.name ?? v.productId,
      image: lowProducts.get(v.productId)?.images?.[0] ?? null,
      color: v.color,
      pattern: v.pattern,
      size: v.size,
      stock: v.stock,
      lowStock: v.lowStock,
    })),
    recentOrders: recent.map((o) => ({
      orderNo: o._id,
      customer: o.customer.name,
      items: o.items.reduce((n, i) => n + i.qty, 0),
      image: o.items[0]?.image ?? null,
      total: o.total,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    })),
  });
});
