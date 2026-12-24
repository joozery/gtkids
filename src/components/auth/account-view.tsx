"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Badge, Button, Callout, Card, Container, Dialog, Flex, Heading, Text } from "@radix-ui/themes";
import { AlertCircle, Check, ChevronDown, Handshake, LogOut, Package, Radio, Truck } from "lucide-react";
import { api, swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusText, type OrderStatus, type PaymentMethod } from "@/lib/types";
import { orderUrl } from "@/lib/my-orders";
import { FormField, FormTextArea } from "@/components/ui/form-field";
import { ThaiAddressFields } from "@/components/checkout/thai-address-fields";
import styles from "./auth.module.css";

type Address = { line1: string; subdistrict: string; district: string; province: string; postcode: string };
type Me = {
  affiliateApply: boolean;
  customer: null | {
    id: string; name: string; email: string | null; picture: string | null; providers: string[]; isAffiliate: boolean;
    profile: null | { name: string; phone: string; address: Address };
    application: null | { status: "pending" | "approved" | "rejected"; decisionNote: string };
  };
};
type Line = { name: string; color: string; pattern: string; size: string; qty: number; price: number; image: string; slug: string };
type Orders = {
  orders: {
    orderNo: string; token: string; createdAt: string; status: OrderStatus; method: PaymentMethod; total: number; subtotal: number;
    shippingFee: number; codFee: number; items: number; image: string; name: string; lines: Line[];
    shipping: null | { carrier: string; trackingNo: string };
  }[];
};

const PROVIDER = { line: "LINE", google: "Google" } as const;
const emptyAddr: Address = { line1: "", subdistrict: "", district: "", province: "", postcode: "" };

export function AccountView() {
  const router = useRouter();
  const me = useSWR<Me>("/me", swrFetcher);
  const c = me.data?.customer;
  const orders = useSWR<Orders>(c ? "/me/orders" : null, swrFetcher);

  useEffect(() => {
    if (me.data && !me.data.customer) router.replace("/login?next=/account");
  }, [me.data, router]);

  async function logout() {
    await api("/me/logout", { body: {} }).catch(() => {});
    await me.mutate({ affiliateApply: false, customer: null }, { revalidate: false });
    router.replace("/");
  }

  if (!c) return null;
  const list = orders.data?.orders ?? [];
  const spent = list.filter((o) => o.status !== "cancelled" && o.status !== "expired").reduce((n, o) => n + o.total, 0);
  const initial = Array.from(c.name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <div className={styles.page}>
      <Container size="4" px="4" py="6">
        <section className={styles.hero}>
          {/* eslint-disable-next-line @next/next/no-img-element -- รูปโปรไฟล์จากผู้ให้บริการภายนอก */}
          {c.picture ? <img src={c.picture} alt="" className={styles.heroAvatar} referrerPolicy="no-referrer" /> : <span className={styles.heroAvatar} data-initial>{initial}</span>}
          <div className={styles.heroText}>
            <Text size="1" className={styles.heroHi}>สวัสดี</Text>
            <Heading as="h1" size="6" className={styles.heroName}>{c.name}</Heading>
            <Text size="2" className={styles.heroSub}>
              {c.email ?? "เข้าสู่ระบบด้วย " + c.providers.map((p) => PROVIDER[p as keyof typeof PROVIDER] ?? p).join(", ")}
              {c.isAffiliate && <Badge color="amber" ml="2" size="1">นายหน้า</Badge>}
            </Text>
          </div>
          <Button variant="soft" color="gray" highContrast onClick={logout} className={styles.heroLogout}><LogOut size={16} /> ออกจากระบบ</Button>
          <div className={styles.stats}>
            <div><b>{orders.data ? list.length : "–"}</b><span>คำสั่งซื้อ</span></div>
            <div><b>{orders.data ? formatPrice(spent) : "–"}</b><span>ยอดสั่งซื้อรวม</span></div>
            <div><b>{list.filter((o) => o.status === "shipped").length}</b><span>กำลังจัดส่ง</span></div>
          </div>
        </section>

        <div className={styles.cols}>
          <Flex direction="column" gap="4" className={styles.side}>
            <AffiliateCard customer={c} canApply={me.data?.affiliateApply ?? false} defaults={c.profile} onChanged={() => me.mutate()} />
            <ProfileCard profile={c.profile} fallbackName={c.name} onSaved={() => me.mutate()} />
          </Flex>

          <Card size="3" className={styles.main}>
            <Flex align="center" gap="2" mb="2"><Package size={18} aria-hidden /><Heading as="h2" size="4">คำสั่งซื้อของฉัน</Heading></Flex>
            {list.map((o) => <OrderRow key={o.orderNo} o={o} />)}
            {orders.data && !list.length && (
              <div className={styles.empty}>
                <Text size="2" color="gray" as="p">ยังไม่มีคำสั่งซื้อ — ออเดอร์ที่สั่งตอนเข้าสู่ระบบจะแสดงที่นี่</Text>
                <Button asChild size="2" mt="3"><NextLink href="/products">เลือกซื้อสินค้า</NextLink></Button>
                <Text size="1" color="gray" as="p" mt="3">ออเดอร์เก่าที่สั่งโดยไม่เข้าสู่ระบบ ดูได้ที่ <NextLink href="/track">ติดตามพัสดุ</NextLink></Text>
              </div>
            )}
          </Card>
        </div>
      </Container>
    </div>
  );
}

/* ── คำสั่งซื้อ + รายการสินค้า ───────────────────────── */
function OrderRow({ o }: { o: Orders["orders"][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.order}>
      <button type="button" className={styles.orderHead} onClick={() => setOpen(!open)} aria-expanded={open}>
        {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
        {o.image ? <img src={o.image} alt="" className={styles.thumb} /> : <span className={styles.thumb} />}
        <Flex direction="column" align="start" style={{ flex: 1, minWidth: 0 }}>
          <Text size="2" weight="medium" truncate style={{ maxWidth: "100%" }}>{o.name}{o.items > 1 ? ` และอีก ${o.items - 1} ชิ้น` : ""}</Text>
          <Text size="1" color="gray">{o.orderNo} · {new Date(o.createdAt).toLocaleDateString("th-TH", { dateStyle: "medium" })}</Text>
        </Flex>
        <Flex direction="column" align="end" gap="1">
          <Text size="2" weight="medium">{formatPrice(o.total)}</Text>
          <Badge color={orderStatusColor[o.status]} size="1">{orderStatusText(o.status, o.method)}</Badge>
        </Flex>
        <ChevronDown size={18} className={styles.chev} data-open={open} aria-hidden />
      </button>
      {open && (
        <div className={styles.orderBody}>
          {o.lines.map((l, i) => (
            <div key={i} className={styles.lineRow}>
              {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
              {l.image ? <img src={l.image} alt="" className={styles.thumb} /> : <span className={styles.thumb} />}
              <Flex direction="column" style={{ flex: 1, minWidth: 0 }}>
                <NextLink href={`/products/${l.slug}`}><Text size="2" weight="medium">{l.name}</Text></NextLink>
                <Text size="1" color="gray">{l.color}{l.pattern ? ` / ${l.pattern}` : ""} · ไซส์ {l.size} · {formatPrice(l.price)} × {l.qty}</Text>
              </Flex>
              <Text size="2">{formatPrice(l.price * l.qty)}</Text>
            </div>
          ))}
          <div className={styles.sum}>
            <span>ค่าสินค้า</span><span>{formatPrice(o.subtotal)}</span>
            <span>ค่าจัดส่ง</span><span>{o.shippingFee ? formatPrice(o.shippingFee) : "ฟรี"}</span>
            {o.codFee > 0 && (<><span>ค่าธรรมเนียมเก็บเงินปลายทาง</span><span>{formatPrice(o.codFee)}</span></>)}
            <b>รวม</b><b>{formatPrice(o.total)}</b>
          </div>
          {o.shipping && (
            <Text as="div" size="2" mt="2"><Truck size={14} style={{ verticalAlign: "-2px" }} /> {o.shipping.carrier} · เลขพัสดุ <b>{o.shipping.trackingNo}</b></Text>
          )}
          <Button asChild size="2" variant="soft" mt="3"><NextLink href={orderUrl(o)}>ดูรายละเอียด / ชำระเงิน</NextLink></Button>
        </div>
      )}
    </div>
  );
}

/* ── แก้ข้อมูลจัดส่ง ───────────────────────── */
function ProfileCard({ profile, fallbackName, onSaved }: { profile: NonNullable<Me["customer"]>["profile"]; fallbackName: string; onSaved: () => void }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ name: profile?.name ?? fallbackName, phone: profile?.phone ?? "", ...(profile?.address ?? emptyAddr) });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const a = profile?.address;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.province || !f.district || !f.subdistrict || !/^\d{5}$/.test(f.postcode)) return setMsg({ ok: false, text: "กรุณาเลือกจังหวัด อำเภอ และตำบลจากรายการ" });
    setBusy(true);
    setMsg(undefined);
    try {
      await api("/me/profile", {
        method: "PUT",
        body: { name: f.name, phone: f.phone, address: { line1: f.line1, subdistrict: f.subdistrict, district: f.district, province: f.province, postcode: f.postcode } },
      });
      onSaved();
      setEdit(false);
      setMsg({ ok: true, text: "บันทึกแล้ว" });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card size="3">
      <Flex justify="between" align="center" mb="2" gap="3">
        <Heading as="h2" size="4">ข้อมูลจัดส่ง</Heading>
        {!edit && <Button size="2" variant="soft" onClick={() => setEdit(true)}>{profile ? "แก้ไข" : "เพิ่มที่อยู่"}</Button>}
      </Flex>
      {!edit ? (
        <>
          {profile && a ? (
            <Text size="2" as="p">
              {profile.name} · {profile.phone}<br />
              {a.line1} {a.subdistrict} {a.district} {a.province} {a.postcode}
            </Text>
          ) : (
            <Text size="2" color="gray">ยังไม่มีที่อยู่ — เพิ่มไว้ที่นี่ หรือจะบันทึกให้อัตโนมัติหลังสั่งซื้อครั้งแรกก็ได้ ข้อมูลนี้จะถูกเติมในหน้าชำระเงินให้</Text>
          )}
          {msg?.ok && <Text size="2" color="green" as="div" mt="2"><Check size={14} style={{ verticalAlign: "-2px" }} /> {msg.text}</Text>}
        </>
      ) : (
        <form onSubmit={save}>
          <Flex direction="column" gap="3">
            <FormField label="ชื่อผู้รับ" required autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <FormField label="เบอร์โทร" required inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <FormTextArea label="บ้านเลขที่ / หมู่บ้าน / ถนน" required rows={2} autoComplete="street-address" value={f.line1} onChange={(e) => setF({ ...f, line1: e.target.value })} />
            <ThaiAddressFields value={{ province: f.province, district: f.district, subdistrict: f.subdistrict, postcode: f.postcode }} onChange={(p) => setF((d) => ({ ...d, ...p }))} />
            {msg && !msg.ok && (
              <Callout.Root color="red" size="1"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{msg.text}</Callout.Text></Callout.Root>
            )}
            <Flex gap="3">
              <Button type="submit" loading={busy}>บันทึก</Button>
              <Button type="button" variant="soft" color="gray" onClick={() => { setEdit(false); setMsg(undefined); }} disabled={busy}>ยกเลิก</Button>
            </Flex>
          </Flex>
        </form>
      )}
    </Card>
  );
}

/* ── สมัคร / เข้าหน้านายหน้า ───────────────────────── */
function AffiliateCard({ customer, canApply, defaults, onChanged }: { customer: NonNullable<Me["customer"]>; canApply: boolean; defaults: NonNullable<Me["customer"]>["profile"]; onChanged: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState<string>();
  const app = customer.application;

  async function enter(to = "/affiliate") {
    setEntering(true);
    setError(undefined);
    try {
      await api("/me/affiliate/enter", { body: {} });
      router.push(to);
    } catch (e) {
      setError((e as Error).message);
      setEntering(false);
    }
  }

  // ไม่ใช่นายหน้า ไม่เคยสมัคร และร้านยังไม่เปิดรับ → ไม่แสดงการ์ด
  if (!customer.isAffiliate && !app && !canApply) return null;

  return (
    <Card size="3">
      <Flex align="start" gap="3" wrap="wrap">
        <Handshake size={22} className="brand-icon" style={{ marginTop: 2 }} aria-hidden />
        <Flex direction="column" gap="1" style={{ flex: 1, minWidth: 200 }}>
          <Heading as="h2" size="4">นายหน้า GT Kids</Heading>
          {customer.isAffiliate ? (
            <Text size="2" color="gray">คุณเป็นนายหน้าแล้ว — ดูยอด ค่าคอม และสร้างลิงก์ไปแชร์ได้ที่หน้านายหน้า</Text>
          ) : app?.status === "pending" ? (
            <Text size="2" color="gray">ส่งใบสมัครแล้ว รอร้านตรวจสอบ เมื่ออนุมัติแล้วจะเข้าหน้านายหน้าได้จากตรงนี้</Text>
          ) : app?.status === "rejected" ? (
            <Text size="2" color="gray">ใบสมัครครั้งก่อนไม่ผ่าน{app.decisionNote ? `: ${app.decisionNote}` : ""} — สมัครใหม่ได้</Text>
          ) : (
            <Text size="2" color="gray">แชร์ลิงก์สินค้าตอนไลฟ์หรือในโซเชียล รับค่าคอมมิชชันทุกออเดอร์ที่ลูกค้าสั่งผ่านลิงก์ของคุณ</Text>
          )}
          {error && <Text size="2" color="red">{error}</Text>}
        </Flex>
        {customer.isAffiliate ? (
          <Flex gap="2" wrap="wrap">
            <Button variant="soft" onClick={() => enter("/affiliate/live")} loading={entering}><Radio size={14} /> ไลฟ์ขายของ</Button>
            <Button onClick={() => enter()} loading={entering}>เข้าหน้านายหน้า</Button>
          </Flex>
        ) : app?.status === "pending" ? (
          <Badge color="amber" size="2">รอตรวจสอบ</Badge>
        ) : canApply ? (
          <Button variant="soft" onClick={() => setOpen(true)}>สมัครเป็นนายหน้า</Button>
        ) : null}
      </Flex>
      {open && <ApplyDialog defaultName={defaults?.name ?? customer.name} defaultPhone={defaults?.phone ?? ""} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} />}
    </Card>
  );
}

function ApplyDialog({ defaultName, defaultPhone, onClose, onDone }: { defaultName: string; defaultPhone: string; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: defaultName, phone: defaultPhone, channel: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api("/me/affiliate-application", { body: f });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Content maxWidth="480px">
        <Dialog.Title>สมัครเป็นนายหน้า</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">ร้านจะตรวจสอบและแจ้งผลในหน้านี้ เมื่ออนุมัติแล้วเข้าหน้านายหน้าได้ด้วยบัญชีเดียวกับที่เข้าสู่ระบบอยู่</Dialog.Description>
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <FormField label="ชื่อที่ใช้" required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <FormField label="เบอร์โทร" required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <FormField label="ช่องทางที่จะขาย" required maxLength={300} placeholder="เช่น TikTok @ชื่อ / Facebook Live / ลิงก์เพจ" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} />
            <FormTextArea label="ข้อความถึงร้าน (ไม่บังคับ)" rows={3} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            {error && <Callout.Root color="red" size="1"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
          </Flex>
          <Flex gap="3" mt="4" justify="end">
            <Button type="button" variant="soft" color="gray" onClick={onClose} disabled={busy}>ยกเลิก</Button>
            <Button type="submit" loading={busy}>ส่งใบสมัคร</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
