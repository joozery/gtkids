import { Hono } from "hono";
import { cols } from "../../db";
import { ApiError } from "../../errors";
import { parse, z } from "../../validate";
import {
  type AdminEnv,
  checkLoginRate,
  clearLoginFailures,
  createUser,
  currentSessionId,
  currentUser,
  hashPassword,
  endSession,
  invalidateSessionCache,
  publicUser,
  recordLoginFailure,
  requireAdmin,
  requireOwner,
  startSession,
  verifyPassword,
} from "../../services/auth";
import { ensureBaseData, seedSampleProducts } from "../../services/seed";
import { revalidateCatalog, revalidateSettings } from "../../revalidate";

export const authRoutes = new Hono<AdminEnv>();

const passwordSchema = z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร").max(128);
const usernameSchema = z.string().trim().min(3, "ชื่อผู้ใช้อย่างน้อย 3 ตัวอักษร").max(40).regex(/^[a-zA-Z0-9._@-]+$/, "ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ - @");

authRoutes.get("/setup-status", async (c) => {
  const { users } = await cols();
  return c.json({ needsSetup: (await users.countDocuments({}, { limit: 1 })) === 0 });
});

/** ตั้งค่าครั้งแรก: สร้างเจ้าของร้าน (ทำได้ครั้งเดียวตอนยังไม่มีผู้ใช้) */
authRoutes.post("/setup", async (c) => {
  const body = parse(
    z.object({ username: usernameSchema, name: z.string().trim().min(1).max(60), password: passwordSchema, sampleData: z.boolean().default(false) }),
    await c.req.json(),
  );
  const { users } = await cols();
  if ((await users.countDocuments({}, { limit: 1 })) > 0) throw new ApiError(409, "already_setup", "ระบบถูกตั้งค่าไปแล้ว");
  const user = await createUser({ ...body, role: "owner" });
  await ensureBaseData();
  if (body.sampleData) await seedSampleProducts(user.username);
  revalidateCatalog();
  revalidateSettings();
  await startSession(c, user._id);
  return c.json({ user: publicUser(user) }, 201);
});

authRoutes.post("/login", async (c) => {
  const body = parse(z.object({ username: z.string().trim().toLowerCase(), password: z.string() }), await c.req.json());
  const key = `${c.req.header("x-forwarded-for") ?? "local"}|${body.username}`;
  checkLoginRate(key);
  const { users } = await cols();
  const user = await users.findOne({ username: body.username });
  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    recordLoginFailure(key);
    throw new ApiError(401, "invalid_credentials", "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
  }
  clearLoginFailures(key);
  await startSession(c, user._id);
  return c.json({ user: publicUser(user) });
});

authRoutes.post("/logout", async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

authRoutes.get("/me", async (c) => {
  const user = await currentUser(c);
  if (!user) throw new ApiError(401, "unauthorized", "กรุณาเข้าสู่ระบบ");
  return c.json({ user: publicUser(user) });
});

/* ---------- พนักงาน (เฉพาะเจ้าของร้าน) ---------- */

authRoutes.get("/users", requireAdmin, requireOwner, async (c) => {
  const { users, sessions } = await cols();
  const [list, activity] = await Promise.all([
    users.find().sort({ createdAt: 1 }).toArray(),
    sessions
      .aggregate<{ _id: string; lastLoginAt: Date; active: number }>([
        { $match: { expiresAt: { $gt: new Date() } } },
        { $group: { _id: "$userId", lastLoginAt: { $max: "$createdAt" }, active: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const byUser = new Map(activity.map((a) => [a._id, a]));
  return c.json({
    users: list.map((u) => ({
      ...publicUser(u),
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: byUser.get(u._id)?.lastLoginAt.toISOString() ?? null,
      activeSessions: byUser.get(u._id)?.active ?? 0,
    })),
  });
});

authRoutes.post("/users", requireAdmin, requireOwner, async (c) => {
  const body = parse(
    z.object({ username: usernameSchema, name: z.string().trim().min(1).max(60), password: passwordSchema, role: z.enum(["owner", "staff"]) }),
    await c.req.json(),
  );
  const user = await createUser(body);
  return c.json({ user: publicUser(user) }, 201);
});

/** แก้ชื่อ / สิทธิ์ — ห้ามเปลี่ยนสิทธิ์ตัวเอง และร้านต้องเหลือเจ้าของอย่างน้อย 1 คน */
authRoutes.patch("/users/:id", requireAdmin, requireOwner, async (c) => {
  const id = c.req.param("id");
  const body = parse(
    z.object({ name: z.string().trim().min(1).max(60).optional(), role: z.enum(["owner", "staff"]).optional() }).strict(),
    await c.req.json(),
  );
  const { users } = await cols();
  const target = await users.findOne({ _id: id });
  if (!target) throw new ApiError(404, "not_found", "ไม่พบผู้ใช้");
  if (body.name === undefined && body.role === undefined) return c.json({ user: publicUser(target) });
  if (body.role && body.role !== target.role) {
    if (id === c.get("user")._id) throw new ApiError(400, "self_role", "เปลี่ยนสิทธิ์ของตัวเองไม่ได้");
    if (target.role === "owner" && (await users.countDocuments({ role: "owner" })) <= 1) {
      throw new ApiError(400, "last_owner", "ร้านต้องมีเจ้าของอย่างน้อย 1 คน");
    }
  }
  const updated = await users.findOneAndUpdate({ _id: id }, { $set: body }, { returnDocument: "after" });
  invalidateSessionCache(); // สิทธิ์ใหม่มีผลทันที
  return c.json({ user: publicUser(updated!) });
});

/** ตั้งรหัสผ่านใหม่ — ผู้ใช้นั้นหลุดจากทุกเครื่อง (ยกเว้นเครื่องที่กำลังใช้ ถ้าเปลี่ยนของตัวเอง) */
authRoutes.post("/users/:id/password", requireAdmin, requireOwner, async (c) => {
  const id = c.req.param("id");
  const body = parse(z.object({ password: passwordSchema }).strict(), await c.req.json());
  const { users, sessions } = await cols();
  const r = await users.updateOne({ _id: id }, { $set: { passwordHash: await hashPassword(body.password) } });
  if (r.matchedCount === 0) throw new ApiError(404, "not_found", "ไม่พบผู้ใช้");
  const keep = id === c.get("user")._id ? currentSessionId(c) : null;
  await sessions.deleteMany(keep ? { userId: id, _id: { $ne: keep } } : { userId: id });
  invalidateSessionCache();
  return c.json({ ok: true });
});

authRoutes.delete("/users/:id", requireAdmin, requireOwner, async (c) => {
  const id = c.req.param("id");
  if (id === c.get("user")._id) throw new ApiError(400, "self_delete", "ลบบัญชีตัวเองไม่ได้");
  const { users, sessions } = await cols();
  const r = await users.deleteOne({ _id: id });
  if (r.deletedCount === 0) throw new ApiError(404, "not_found", "ไม่พบผู้ใช้");
  await sessions.deleteMany({ userId: id });
  invalidateSessionCache(); // ผู้ใช้ที่ถูกลบต้องหลุดทันที
  return c.json({ ok: true });
});
