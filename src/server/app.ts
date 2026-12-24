import { Hono } from "hono";
import { ApiError } from "./errors";
import { publicRoutes } from "./routes/public";
import { uploadRoutes } from "./routes/uploads";
import { authRoutes } from "./routes/admin/auth";
import { dashboardRoutes } from "./routes/admin/dashboard";
import { orderRoutes } from "./routes/admin/orders";
import { productRoutes } from "./routes/admin/products";
import { categoryRoutes } from "./routes/admin/categories";
import { stockRoutes } from "./routes/admin/stock";
import { settingsRoutes } from "./routes/admin/settings";
import { chatRoutes } from "./routes/admin/chats";
import { integrationRoutes } from "./routes/admin/integrations";
import { affiliateAdminRoutes } from "./routes/admin/affiliates";
import { liveAdminRoutes } from "./routes/admin/lives";
import { livePublicRoutes } from "./routes/live";
import { authLoginRoutes } from "./routes/auth";
import { meRoutes } from "./routes/me";
import { affiliateRoutes } from "./routes/affiliate";
import { webhookRoutes } from "./routes/webhooks";
import { v1Routes } from "./routes/v1";
import { type AdminEnv, requireAdmin } from "./services/auth";

/** หลังบ้านทั้งหมด (ต้องล็อกอิน) */
const admin = new Hono<AdminEnv>()
  .route("/", authRoutes) // setup/login/logout/me ไม่ต้องล็อกอิน (เช็คเองในไฟล์)
  .use("/dashboard/*", requireAdmin)
  .use("/orders/*", requireAdmin)
  .use("/products/*", requireAdmin)
  .use("/categories/*", requireAdmin)
  .use("/stock/*", requireAdmin)
  .use("/settings/*", requireAdmin)
  .use("/chats/*", requireAdmin)
  .use("/integrations/*", requireAdmin)
  .use("/affiliates/*", requireAdmin)
  .use("/affiliates", requireAdmin)
  .use("/lives/*", requireAdmin)
  .use("/lives", requireAdmin)
  .route("/dashboard", dashboardRoutes)
  .route("/orders", orderRoutes)
  .route("/products", productRoutes)
  .route("/categories", categoryRoutes)
  .route("/stock", stockRoutes)
  .route("/settings", settingsRoutes)
  .route("/chats", chatRoutes)
  .route("/integrations", integrationRoutes)
  .route("/affiliates", affiliateAdminRoutes)
  .route("/lives", liveAdminRoutes);

export const app = new Hono()
  .basePath("/api")
  .route("/", publicRoutes)
  .route("/uploads", uploadRoutes)
  .route("/webhooks", webhookRoutes)
  .route("/affiliate", affiliateRoutes)
  .route("/lives", livePublicRoutes)
  .route("/auth", authLoginRoutes)
  .route("/me", meRoutes)
  .route("/admin", admin)
  .route("/v1", v1Routes);

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
  }
  console.error("[api]", c.req.method, c.req.path, err);
  return c.json({ error: { code: "internal", message: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่" } }, 500);
});

app.notFound((c) => c.json({ error: { code: "not_found", message: "ไม่พบ API นี้" } }, 404));
