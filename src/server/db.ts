import "server-only";
import { MongoClient, type Collection, type Db } from "mongodb";
import { ApiError } from "./errors";
import type {
  CategoryDoc,
  ChatConversationDoc,
  ChatMessageDoc,
  CounterDoc,
  IntegrationDoc,
  MovementDoc,
  OrderDoc,
  ProductDoc,
  SessionDoc,
  SettingsDoc,
  UserDoc,
  AffiliateDoc,
  CustomerDoc,
  OAuthStateDoc,
  AffiliatePayoutDoc,
  VariantDoc,
  LiveDoc,
} from "./types";

/** MongoClient เดียวต่อ process — เก็บที่ globalThis กัน hot-reload เปิด connection ซ้ำ */
const g = globalThis as unknown as { __gtkidsDb?: Promise<Db> };

export function isDbConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export function getDb(): Promise<Db> {
  if (!g.__gtkidsDb) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new ApiError(503, "db_not_configured", "ยังไม่ได้ตั้งค่า MONGODB_URI ใน .env.local");
    const client = new MongoClient(uri, {
      maxPoolSize: 20,
      minPoolSize: 4,
      maxIdleTimeMS: 10 * 60_000,
      serverSelectionTimeoutMS: 5_000,
      // MongoDB บน VPS เป็น standalone — ไม่มี transaction / retryable writes
      retryWrites: false,
      ignoreUndefined: true,
    });
    g.__gtkidsDb = client
      .connect()
      .then(async () => {
        const db = client.db(process.env.MONGODB_DB || "gtkids");
        await ensureIndexes(db);
        return db;
      })
      .catch((e) => {
        g.__gtkidsDb = undefined; // ลองใหม่ในคำขอถัดไป
        throw new ApiError(503, "db_unavailable", `เชื่อมต่อฐานข้อมูลไม่ได้: ${(e as Error).message}`);
      });
  }
  return g.__gtkidsDb;
}

export async function cols() {
  const db = await getDb();
  return {
    categories: db.collection<CategoryDoc>("categories"),
    products: db.collection<ProductDoc>("products"),
    variants: db.collection<VariantDoc>("variants"),
    movements: db.collection<MovementDoc>("stock_movements"),
    orders: db.collection<OrderDoc>("orders"),
    settings: db.collection<SettingsDoc>("settings"),
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    counters: db.collection<CounterDoc>("counters"),
    conversations: db.collection<ChatConversationDoc>("chat_conversations"),
    messages: db.collection<ChatMessageDoc>("chat_messages"),
    integrations: db.collection<IntegrationDoc>("integrations"),
    affiliates: db.collection<AffiliateDoc>("affiliates"),
    affiliatePayouts: db.collection<AffiliatePayoutDoc>("affiliate_payouts"),
    customers: db.collection<CustomerDoc>("customers"),
    oauthStates: db.collection<OAuthStateDoc>("oauth_states"),
    lives: db.collection<LiveDoc>("lives"),
  };
}

export type Cols = Awaited<ReturnType<typeof cols>>;
export type { Collection };

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("products").createIndex({ active: 1, category: 1, sort: 1 }),
    db.collection("variants").createIndex({ productId: 1, sort: 1 }),
    db.collection("variants").createIndex({ active: 1, stock: 1 }),
    db.collection("stock_movements").createIndex({ sku: 1, at: -1 }),
    db.collection("orders").createIndex({ status: 1, createdAt: -1 }),
    db.collection("orders").createIndex({ status: 1, expiresAt: 1 }),
    db.collection("orders").createIndex({ "customer.phone": 1 }),
    db.collection("users").createIndex({ username: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("affiliates").createIndex({ code: 1 }, { unique: true }),
    db.collection("affiliates").createIndex({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: "string" } } }),
    db.collection("affiliates").createIndex({ inviteHash: 1 }, { sparse: true }),
    db.collection("affiliates").createIndex({ identityKeys: 1 }, { unique: true, partialFilterExpression: { identityKeys: { $type: "string" } } }),
    db.collection("customers").createIndex({ identityKeys: 1 }, { unique: true }),
    db.collection("customers").createIndex({ email: 1 }, { sparse: true }),
    db.collection("oauth_states").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("orders").createIndex({ customerId: 1, createdAt: -1 }, { sparse: true }),
    db.collection("affiliate_payouts").createIndex({ affiliateId: 1, at: -1 }),
    db.collection("lives").createIndex({ status: 1, startedAt: -1 }),
    db.collection("lives").createIndex({ affiliateId: 1, createdAt: -1 }, { sparse: true }),
    db.collection("orders").createIndex({ "affiliate.id": 1, createdAt: -1 }, { sparse: true }),
    db.collection("chat_conversations").createIndex({ "lastMessage.at": -1, _id: -1 }),
    db.collection("chat_messages").createIndex({ conversationId: 1, at: -1, _id: -1 }),
    db.collection("chat_messages").createIndex(
      { webhookEventId: 1 },
      { unique: true, partialFilterExpression: { webhookEventId: { $type: "string" } } },
    ),
  ]);
}
