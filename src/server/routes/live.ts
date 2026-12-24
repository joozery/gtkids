import { Hono } from "hono";
import { cols } from "../db";
import { notFound } from "../errors";
import { publicLive } from "../services/lives";
import { getSettings } from "../services/settings";

/** ผู้ชมไลฟ์ (ไม่ต้องล็อกอิน) — /api/lives */
export const livePublicRoutes = new Hono();

/** ห้องที่กำลังไลฟ์อยู่ */
livePublicRoutes.get("/", async (c) => {
  c.header("Cache-Control", "no-store");
  const settings = await getSettings();
  if (!settings.live.enabled) return c.json({ enabled: false, lives: [] });
  const { lives } = await cols();
  const list = await lives.find({ status: "live" }).sort({ startedAt: -1 }).limit(24).toArray();
  return c.json({
    enabled: true,
    lives: await Promise.all(
      list.map(async (l) => {
        const p = await publicLive(l);
        return { id: p.id, title: p.title, hostName: p.hostName, startedAt: p.startedAt, image: p.lines[0]?.image ?? "", items: p.lines.length };
      }),
    ),
  });
});

livePublicRoutes.get("/:id", async (c) => {
  c.header("Cache-Control", "no-store");
  const settings = await getSettings();
  const { lives } = await cols();
  const l = await lives.findOne({ _id: c.req.param("id") });
  if (!l || !settings.live.enabled) throw notFound("ห้องไลฟ์");
  return c.json({ live: await publicLive(l) });
});
