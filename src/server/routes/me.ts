import { Hono } from "hono";
import { cols } from "../db";
import { parse, phoneSchema, z } from "../validate";
import { currentCustomer, endCustomerSession, publicCustomer, requireCustomer, type CustomerEnv } from "../services/customers";

/** บัญชีลูกค้า — /api/me/* (คุกกี้ gt_cust) */
export const meRoutes = new Hono<CustomerEnv>();

/** ล็อกอินอยู่ไหม — ไม่ล็อกอินคืน customer: null (ไม่ใช่ error) ให้หน้าร้านเรียกได้ทุกหน้า */
meRoutes.get("/", async (c) => {
  const cust = await currentCustomer(c);
  c.header("Cache-Control", "no-store");
  return c.json({ customer: cust ? publicCustomer(cust) : null });
});

meRoutes.post("/logout", async (c) => {
  await endCustomerSession(c);
  return c.json({ ok: true });
});

meRoutes.put("/profile", requireCustomer, async (c) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1).max(100),
      phone: phoneSchema,
      address: z.object({
        line1: z.string().trim().min(1).max(300),
        subdistrict: z.string().trim().max(100),
        district: z.string().trim().max(100),
        province: z.string().trim().max(100),
        postcode: z.string().trim().regex(/^\d{5}$|^$/, "รหัสไปรษณีย์ไม่ถูกต้อง"),
      }),
    }),
    await c.req.json(),
  );
  const { customers } = await cols();
  await customers.updateOne({ _id: c.get("customer")._id }, { $set: { profile: body } });
  return c.json({ ok: true });
});

meRoutes.get("/orders", requireCustomer, async (c) => {
  const { orders } = await cols();
  const list = await orders.find({ customerId: c.get("customer")._id }).sort({ createdAt: -1 }).limit(50).toArray();
  return c.json({
    orders: list.map((o) => ({
      orderNo: o._id,
      token: o.accessToken,
      createdAt: o.createdAt,
      status: o.status,
      method: o.payment.method,
      total: o.total,
      items: o.items.reduce((n, i) => n + i.qty, 0),
      image: o.items[0]?.image ?? "",
      name: o.items[0]?.name ?? "",
    })),
  });
});
