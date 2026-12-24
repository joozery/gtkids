"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import Image from "next/image";
import { Badge, Button, Callout, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { AlertCircle, Check, Clock, Copy, LogOut, Radio, Receipt, TrendingUp, Wallet } from "lucide-react";
import { api, swrFetcher, ApiClientError } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { commissionColor, commissionLabel, rateText, type AffiliateRate, type CommissionState } from "@/lib/affiliate";
import { BankLogo } from "@/components/common/bank-logo";
import { BANKS, findBank } from "@/lib/banks";
import { LinkBuilder } from "./link-builder";
import { LiveStudio } from "@/components/live/live-studio";
import { useProviders } from "@/components/auth/oauth-buttons";
import styles from "./portal.module.css";

type Stats = Record<CommissionState, { orders: number; amount: number }> & { sales: number };
type Me = {
  affiliate: { id: string; name: string; code: string; username?: string; providers: string[]; hasPassword: boolean; payout: { method: "promptpay" | "bank"; bankName: string; accountName: string; accountNo: string } | null };
  enabled: boolean;
  windowDays: number;
  effectiveRate: AffiliateRate;
  stats: Stats;
};
type Orders = {
  orders: { orderNo: string; createdAt: string; subtotal: number; items: number; commission: number; state: CommissionState }[];
  payouts: { id: string; amount: number; orders: number; at: string }[];
};

const dt = (s: string) => new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });

export function AffiliateDashboard() {
  const router = useRouter();
  const me = useSWR<Me>("/affiliate/me", swrFetcher, { revalidateOnFocus: true });
  const orders = useSWR<Orders>(me.data ? "/affiliate/orders" : null, swrFetcher);

  useEffect(() => {
    if (me.error instanceof ApiClientError && me.error.status === 401) router.replace("/affiliate/login");
  }, [me.error, router]);

  async function logout() {
    await api("/affiliate/logout", { body: {} }).catch(() => {});
    router.replace("/affiliate/login");
  }

  const d = me.data;
  const s = d?.stats;
  const orderCount = s ? s.pending.orders + s.approved.orders + s.paid.orders : 0;

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <div className={styles.topIn}>
          <div className={styles.brand}>
            <Image src="/images/logo.png" alt="GT Kids" width={90} height={42} style={{ height: "auto" }} />
            <span>นายหน้า<small>{d ? `${d.affiliate.name} · รหัส ${d.affiliate.code}` : "กำลังโหลด…"}</small></span>
          </div>
          <Button variant="soft" color="gray" onClick={logout}><LogOut size={16} /> ออกจากระบบ</Button>
        </div>
      </header>

      <main className={styles.main}>
        {me.error && !(me.error instanceof ApiClientError && me.error.status === 401) && (
          <Callout.Root color="red"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{me.error.message}</Callout.Text></Callout.Root>
        )}

        {d && !d.enabled && (
          <Callout.Root color="amber">
            <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
            <Callout.Text>ขณะนี้ร้านปิดระบบนายหน้าชั่วคราว — ออเดอร์ที่สั่งผ่านลิงก์ของคุณตอนนี้จะไม่นับค่าคอม</Callout.Text>
          </Callout.Root>
        )}

        {d && s && (
          <>
            <section className={styles.hero}>
              <div className={styles.heroTop}>
                <div>
                  <small>สวัสดี</small>
                  <h1>{d.affiliate.name}</h1>
                </div>
                <CodeChip code={d.affiliate.code} />
              </div>
              <div className={styles.heroMain}>
                <span>ค่าคอมรอจ่าย</span>
                <b>{formatPrice(s.approved.amount)}</b>
                <small>{s.approved.orders} ออเดอร์ · อัตราคอม {rateText(d.effectiveRate)}</small>
              </div>
            </section>

            <div className={styles.stats}>
              <div className={styles.stat} data-tone="green"><Wallet size={18} /><span>จ่ายแล้ว</span><b>{formatPrice(s.paid.amount)}</b><small>{s.paid.orders} ออเดอร์</small></div>
              <div className={styles.stat} data-tone="amber"><Clock size={18} /><span>รอเงื่อนไข</span><b>{formatPrice(s.pending.amount)}</b><small>{s.pending.orders} ออเดอร์</small></div>
              <div className={styles.stat} data-tone="blue"><TrendingUp size={18} /><span>ยอดขายที่พามา</span><b>{formatPrice(s.sales)}</b><small>{orderCount} ออเดอร์</small></div>
            </div>
            <Text size="1" color="gray">
              ค่าคอมคิดจากยอดสินค้า (ไม่รวมค่าส่ง) · ออเดอร์โอนเงินนับเมื่อลูกค้าชำระแล้ว ส่วนเก็บเงินปลายทางนับเมื่อร้านจัดส่งแล้ว · ลิงก์มีผล {d.windowDays} วันหลังลูกค้ากด
            </Text>

            <div className={styles.cols}>
              <div className={styles.colMain}>
                <div className={styles.card} id="live" style={{ scrollMarginTop: 16 }}>
                  <h2><Radio size={18} /> ไลฟ์ขายของ</h2>
                  <p>ผู้ชมที่เข้าห้องไลฟ์ของคุณแล้วสั่งซื้อ จะนับเป็นค่าคอมของคุณอัตโนมัติ</p>
                  <LiveStudio base="/affiliate/lives" />
                </div>

                <LinkBuilder code={d.affiliate.code} />

                <div className={styles.card}>
                  <h2><Receipt size={18} /> ออเดอร์ของฉัน</h2>
                  <p>ไม่แสดงข้อมูลส่วนตัวของลูกค้า</p>
                  <div className={styles.orders}>
                    {orders.data?.orders.map((o) => (
                      <div key={o.orderNo} className={styles.order}>
                        <div className={styles.oMain}>
                          <span className={styles.mono}>{o.orderNo}</span>
                          <small>{dt(o.createdAt)} · {o.items} ชิ้น</small>
                        </div>
                        <div className={styles.oAmt}>
                          <small>ยอดสินค้า {formatPrice(o.subtotal)}</small>
                          <b>+{formatPrice(o.commission)}</b>
                        </div>
                        <Badge color={commissionColor[o.state]} size="1">{commissionLabel[o.state]}</Badge>
                      </div>
                    ))}
                  </div>
                  {orders.data && !orders.data.orders.length && <Text as="div" size="2" color="gray" align="center" my="4">ยังไม่มีออเดอร์ — เริ่มแชร์ลิงก์ด้านบนได้เลย</Text>}
                  {!!orders.data?.payouts.length && (
                    <>
                      <Text as="div" size="2" weight="bold" mt="4" mb="1">ประวัติการรับเงิน</Text>
                      {orders.data.payouts.map((p) => (
                        <div key={p.id} className={styles.line}><span>{dt(p.at)} · {p.orders} ออเดอร์</span><b>{formatPrice(p.amount)}</b></div>
                      ))}
                    </>
                  )}
                </div>
              </div>

              <div className={styles.colSide}>
                <PayoutForm initial={d.affiliate.payout} onSaved={() => me.mutate()} />
                <ConnectedAccounts providers={d.affiliate.providers} hasPassword={d.affiliate.hasPassword} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function PayoutForm({ initial, onSaved }: { initial: Me["affiliate"]["payout"]; onSaved: () => void }) {
  const [f, setF] = useState(initial ?? { method: "promptpay" as const, bankName: "", accountName: "", accountNo: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(undefined);
    try {
      if (f.method === "bank" && !f.bankName) throw new Error("กรุณาเลือกธนาคาร");
      await api("/affiliate/me/payout", { method: "PATCH", body: { ...f, bankName: f.method === "bank" ? f.bankName : "" } });
      setMsg({ ok: true, text: "บันทึกแล้ว" });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={save}>
      <h2>บัญชีรับค่าคอม</h2>
      <p>ร้านจะโอนค่าคอมเข้าบัญชีนี้</p>
      {initial && (
        <div className={styles.acct}>
          {initial.method === "bank" ? <BankLogo name={initial.bankName} size={40} /> : <span className={styles.ppMark}>PromptPay</span>}
          <div>
            <b>{initial.method === "bank" ? initial.bankName : "พร้อมเพย์"}</b>
            <span>{initial.accountName} · {initial.accountNo}</span>
          </div>
        </div>
      )}
      <Flex direction="column" gap="3">
        <Select.Root value={f.method} onValueChange={(method) => setF({ ...f, method: method as "promptpay" | "bank" })}>
          <Select.Trigger />
          <Select.Content position="popper">
            <Select.Item value="promptpay">พร้อมเพย์ (เบอร์โทร/เลขบัตร)</Select.Item>
            <Select.Item value="bank">บัญชีธนาคาร</Select.Item>
          </Select.Content>
        </Select.Root>
        {f.method === "bank" && (
          <Select.Root value={f.bankName ? findBank(f.bankName)?.name ?? f.bankName : ""} onValueChange={(bankName) => setF({ ...f, bankName })} required>
            <Select.Trigger placeholder="เลือกธนาคาร" />
            <Select.Content position="popper">
              {f.bankName && !findBank(f.bankName) && <Select.Item value={f.bankName}>{f.bankName}</Select.Item>}
              {BANKS.map((b) => (
                <Select.Item key={b.key} value={b.name}>
                  <Flex align="center" gap="2"><BankLogo name={b.name} size={22} />{b.name}</Flex>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        )}
        <TextField.Root required placeholder="ชื่อบัญชี" maxLength={100} value={f.accountName} onChange={(e) => setF({ ...f, accountName: e.target.value })} />
        <TextField.Root required inputMode="numeric" placeholder={f.method === "promptpay" ? "เบอร์พร้อมเพย์" : "เลขบัญชี"} maxLength={30} value={f.accountNo} onChange={(e) => setF({ ...f, accountNo: e.target.value })} />
        <Flex align="center" gap="3">
          <Button type="submit" loading={busy}>บันทึก</Button>
          {msg && <Text size="2" color={msg.ok ? "green" : "red"}>{msg.ok && <Check size={14} style={{ verticalAlign: "-2px" }} />} {msg.text}</Text>}
        </Flex>
      </Flex>
    </form>
  );
}

function CodeChip({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={styles.codeChip} onClick={() => navigator.clipboard.writeText(code).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })} aria-label="คัดลอกรหัสนายหน้า">
      <span>รหัสของคุณ</span><b>{code}</b>{ok ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

const PROVIDER_LABEL = { line: "LINE", google: "Google" } as const;

function ConnectedAccounts({ providers, hasPassword }: { providers: string[]; hasPassword: boolean }) {
  const enabled = useProviders();
  const available = (["line", "google"] as const).filter((p) => enabled?.[p]);
  if (!providers.length && !available.length) return null;
  return (
    <div className={styles.card}>
      <h2>บัญชีสำหรับเข้าสู่ระบบ</h2>
      <p>ผูกบัญชี LINE หรือ Google เพื่อเข้าสู่ระบบได้โดยไม่ต้องจำรหัสผ่าน{hasPassword ? "" : " (ตอนนี้บัญชีนี้ยังไม่มีรหัสผ่าน)"}</p>
      <Flex gap="2" wrap="wrap">
        {available.map((p) =>
          providers.includes(p) ? (
            <Badge key={p} color="green" size="2"><Check size={14} /> เชื่อม {PROVIDER_LABEL[p]} แล้ว</Badge>
          ) : (
            <Button key={p} asChild variant="soft"><a href={`/api/auth/${p}/start?intent=affiliate-link`}>เชื่อมบัญชี {PROVIDER_LABEL[p]}</a></Button>
          ),
        )}
      </Flex>
    </div>
  );
}
