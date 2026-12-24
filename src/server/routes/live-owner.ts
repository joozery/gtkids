import type { Context, Env, Hono } from "hono";
import { parse } from "../validate";
import {
  createLive,
  findOwn,
  liveEditSchema,
  listOwn,
  ownerLive,
  removeLive,
  resetKey,
  sellableProducts,
  setStatus,
  updateLive,
  type Owner,
} from "../services/lives";
import { getSettings } from "../services/settings";

/** เส้นทางจัดการห้องไลฟ์ — ใช้ร่วมกันระหว่างหลังบ้าน (/admin/lives) และนายหน้า (/affiliate/lives) */
export function mountLiveOwnerRoutes<E extends Env>(r: Hono<E>, who: (c: Context<E>) => { owner: Owner; hostName: string }) {
  r.get("/", async (c) => {
    const s = await getSettings(true);
    const { owner } = who(c);
    c.header("Cache-Control", "no-store");
    return c.json({ lives: await listOwn(owner), ingest: Boolean(s.live.ingestUrl), enabled: s.live.enabled && (owner.type === "admin" || s.live.affiliateAllowed) });
  });
  r.get("/products", async (c) => c.json({ products: await sellableProducts() }));
  r.post("/", async (c) => {
    const { owner, hostName } = who(c);
    const l = await createLive(owner, parse(liveEditSchema, await c.req.json()), hostName);
    return c.json({ live: await ownerLive(l) }, 201);
  });
  r.get("/:id", async (c) => c.json({ live: await ownerLive(await findOwn(who(c).owner, c.req.param("id"))) }));
  r.put("/:id", async (c) => {
    const l = await updateLive(who(c).owner, c.req.param("id"), parse(liveEditSchema, await c.req.json()));
    return c.json({ live: await ownerLive(l) });
  });
  r.post("/:id/start", async (c) => c.json({ live: await ownerLive(await setStatus(who(c).owner, c.req.param("id"), "live")) }));
  r.post("/:id/end", async (c) => c.json({ live: await ownerLive(await setStatus(who(c).owner, c.req.param("id"), "ended")) }));
  r.post("/:id/reset-key", async (c) => c.json({ live: await ownerLive(await resetKey(who(c).owner, c.req.param("id"))) }));
  r.delete("/:id", async (c) => {
    await removeLive(who(c).owner, c.req.param("id"));
    return c.json({ ok: true });
  });
}
