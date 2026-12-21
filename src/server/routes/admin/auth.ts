import { Hono } from "hono";
import { cols } from "../../db";
import { ApiError } from "../../errors";
import { parse, z } from "../../validate";
import {
  type AdminEnv,
  checkLoginRate,
  clearLoginFailures,
  createUser,
  currentUser,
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
  const { users } = await cols();
  const list = await users.find().sort({ createdAt: 1 }).toArray();
  return c.json({ users: list.map(publicUser) });
});

authRoutes.post("/users", requireAdmin, requireOwner, async (c) => {
  const body = parse(
    z.object({ username: usernameSchema, name: z.string().trim().min(1).max(60), password: passwordSchema, role: z.enum(["owner", "staff"]) }),
    await c.req.json(),
  );
  const user = await createUser(body);
  return c.json({ user: publicUser(user) }, 201);
});

authRoutes.delete("/users/:id", requireAdmin, requireOwner, async (c) => {
  const id = c.req.param("id");
  if (id === c.get("user")._id) throw new ApiError(400, "self_delete", "ลบบัญชีตัวเองไม่ได้");
  const { users, sessions } = await cols();
  await Promise.all([users.deleteOne({ _id: id }), sessions.deleteMany({ userId: id })]);
  invalidateSessionCache(); // ผู้ใช้ที่ถูกลบต้องหลุดทันที
  return c.json({ ok: true });
});
