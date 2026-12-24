import { Hono } from "hono";
import type { AdminEnv } from "../../services/auth";
import { mountLiveOwnerRoutes } from "../live-owner";

/** ไลฟ์ของร้าน (แอดมิน/พนักงานทุกคนจัดการได้) */
export const liveAdminRoutes = new Hono<AdminEnv>();
mountLiveOwnerRoutes(liveAdminRoutes, () => ({ owner: { type: "admin" }, hostName: "GT Kids" }));
