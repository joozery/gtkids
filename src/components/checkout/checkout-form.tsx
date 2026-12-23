"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Callout, Card, Flex, Grid, Heading, RadioCards, Select, Text } from "@radix-ui/themes";
import { AlertCircle, Banknote, Landmark, QrCode } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import { OAuthButtons, useProviders } from "@/components/auth/oauth-buttons";
import { getStoredRef } from "@/lib/ref";
import { codFeeBadge, codFeeFor, codTierNote } from "@/lib/cod";
import { saveMyOrder, orderUrl } from "@/lib/my-orders";
import { useLocalStorage } from "@/lib/use-local-storage";
import type { ContactChannel, PaymentMethod } from "@/lib/types";
import { useCart, useCartActions } from "@/providers/cart-provider";
import { useStoreSettings } from "@/providers/store-status";
import { FormField, FormTextArea } from "@/components/ui/form-field";
import { ThaiAddressFields } from "./thai-address-fields";
import { OrderSummary } from "@/components/cart/order-summary";
import { useCartQuote } from "@/components/cart/use-cart-quote";
import styles from "./checkout.module.css";

type Draft = {
  name: string;
  phone: string;
  contactType: ContactChannel["type"];
  contactValue: string;
  line1: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
  paymentMethod: PaymentMethod | "";
  note: string;
};

const emptyDraft: Draft = {
  name: "",
  phone: "",
  contactType: "line",
  contactValue: "",
  line1: "",
  subdistrict: "",
  district: "",
  province: "",
  postcode: "",
  paymentMethod: "",
  note: "",
};

const DRAFT_KEY = "gtkids-checkout-draft";

const contactLabels: Record<ContactChannel["type"], string> = {
  line: "LINE ID",
  facebook: "Facebook",
  phone: "โทรศัพท์ (เบอร์เดียวกับด้านบน)",
  other: "อื่นๆ",
};

export function CheckoutForm() {
  const router = useRouter();
  const { items, hydrated } = useCart();
  const { clear } = useCartActions();
  const { settings } = useStoreSettings();
  const { quote, issues } = useCartQuote();
  // ข้อมูลที่กรอกถูกจำไว้ — ลูกค้าเผลอปิดแอปแล้วกลับมาก็ยังอยู่
  const [draft, setDraft, { ready, clear: clearDraft }] = useLocalStorage<Draft>(DRAFT_KEY, emptyDraft);
  const { data: me } = useSWR<{ customer: { name: string; profile: { name: string; phone: string; address: { line1: string; subdistrict: string; district: string; province: string; postcode: string } } | null } | null }>("/me", swrFetcher, { revalidateOnFocus: false });
  const providers = useProviders();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const set = <K extends keyof Draft>(k: K) => (v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const input = (k: keyof Draft) => ({
    value: draft[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k)(e.target.value as never),
  });

  // ครั้งถัดไปเติมชื่อ/ที่อยู่เดิมให้อัตโนมัติ
  useEffect(() => {
    if (!ready || draft.name || draft.line1) return;
    try {
      const last = localStorage.getItem("gtkids-last-address");
      if (last) setDraft({ ...emptyDraft, ...JSON.parse(last) });
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once after hydration
  }, [ready]);

  // ลูกค้าที่ล็อกอิน: เติมชื่อ/เบอร์/ที่อยู่ที่บันทึกไว้ (ถ้ายังไม่ได้กรอกอะไร)
  const profile = me?.customer?.profile;
  useEffect(() => {
    if (!ready || !profile || draft.name || draft.line1) return;
    setDraft((d) => ({
      ...d,
      name: profile.name,
      phone: profile.phone,
      line1: profile.address.line1,
      subdistrict: profile.address.subdistrict,
      district: profile.address.district,
      province: profile.address.province,
      postcode: profile.address.postcode,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- เติมครั้งเดียวเมื่อโหลดโปรไฟล์เสร็จ
  }, [ready, profile]);

  if (!hydrated || !ready) return null;

  if (items.length === 0) {
    return (
      <Card size="3">
        <Flex direction="column" align="center" gap="3" py="5">
          <Text size="3">ยังไม่มีสินค้าในตะกร้า</Text>
          <Button asChild>
            <NextLink href="/products">เลือกซื้อสินค้า</NextLink>
          </Button>
        </Flex>
      </Card>
    );
  }

  const methods = [
    settings?.payment.promptpay.enabled && { value: "promptpay" as const, label: "พร้อมเพย์ (สแกน QR)", icon: QrCode },
    settings?.payment.bank.enabled && { value: "bank" as const, label: "โอนผ่านบัญชีธนาคาร", icon: Landmark },
    settings?.payment.cod.enabled && {
      value: "cod" as const,
      label: "เก็บเงินปลายทาง (COD)",
      icon: Banknote,
      badge: codFeeBadge(settings.payment.cod, quote ? quote.subtotal + quote.shippingFee : undefined),
      hint: [settings.payment.cod.note, codTierNote(settings.payment.cod)].filter(Boolean).join(" · "),
    },
  ].filter(Boolean) as { value: PaymentMethod; label: string; icon: typeof QrCode; badge?: string; hint?: string }[];
  const paymentMethod = methods.some((m) => m.value === draft.paymentMethod) ? draft.paymentMethod : methods[0]?.value;
  const closed = settings && !settings.storeOpen;
  const codFee = paymentMethod === "cod" && quote && settings ? codFeeFor(quote.subtotal + quote.shippingFee, settings.payment.cod) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentMethod) return setError("ยังไม่มีช่องทางชำระเงินที่เปิดใช้งาน กรุณาติดต่อร้าน");
    if (!draft.province || !draft.district || !draft.subdistrict || !/^\d{5}$/.test(draft.postcode)) {
      return setError("กรุณาเลือกจังหวัด อำเภอ และตำบลจากรายการ");
    }
    setSubmitting(true);
    setError(undefined);
    try {
      const res = await api<{ orderNo: string; accessToken: string }>("/orders", {
        body: {
          items: items.map((i) => ({ sku: i.sku, qty: i.qty })),
          customer: {
            name: draft.name,
            phone: draft.phone,
            contact: { type: draft.contactType, value: draft.contactType === "phone" ? draft.phone : draft.contactValue },
          },
          address: {
            line1: draft.line1,
            subdistrict: draft.subdistrict,
            district: draft.district,
            province: draft.province,
            postcode: draft.postcode,
          },
          paymentMethod,
          note: draft.note || undefined,
          ref: getStoredRef(),
        },
      });
      const ref = { orderNo: res.orderNo, token: res.accessToken, createdAt: new Date().toISOString() };
      saveMyOrder(ref);
      clear();
      // เก็บชื่อ/ที่อยู่ไว้ใช้ครั้งหน้า แต่ลบสถานะ "กำลังสั่งซื้อ"
      localStorage.setItem("gtkids-last-address", JSON.stringify({ ...draft, note: "" }));
      clearDraft();
      router.replace(orderUrl(ref));
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <Grid columns={{ initial: "1", md: "1fr 360px" }} gap="5" align="start">
        <Flex direction="column" gap="4">
          <Card size="3">
            <Heading as="h2" size="4" mb="4">ข้อมูลผู้รับ</Heading>
            <Flex direction="column" gap="3">
              <Grid columns={{ initial: "1", sm: "2" }} gap="3">
                <FormField label="ชื่อ-นามสกุล" required autoComplete="name" {...input("name")} />
                <FormField label="เบอร์โทร" required type="tel" inputMode="tel" autoComplete="tel" placeholder="08x-xxx-xxxx" {...input("phone")} />
              </Grid>
              <Grid columns={{ initial: "1", sm: "200px 1fr" }} gap="3" align="end">
                <label>
                  <Text as="div" size="2" mb="1" weight="medium">ช่องทางติดต่อ</Text>
                  <Select.Root value={draft.contactType} onValueChange={(v) => set("contactType")(v as Draft["contactType"])}>
                    <Select.Trigger className={styles.full} />
                    <Select.Content>
                      {Object.entries(contactLabels).map(([k, label]) => (
                        <Select.Item key={k} value={k}>{label.split(" ")[0]}</Select.Item>
                      ))}
                    </Select.Content>
                  </Select.Root>
                </label>
                {draft.contactType !== "phone" && (
                  <FormField label={contactLabels[draft.contactType]} required {...input("contactValue")} />
                )}
              </Grid>
            </Flex>
          </Card>

          {me && !me.customer && providers && (providers.line || providers.google) && (
            <Card size="3">
              <Text as="div" size="2" weight="medium" mb="1">มีบัญชีอยู่แล้ว?</Text>
              <Text as="div" size="2" color="gray" mb="3">เข้าสู่ระบบเพื่อเติมชื่อและที่อยู่ให้อัตโนมัติ — หรือกรอกด้านล่างแล้วสั่งซื้อได้เลยโดยไม่ต้องเข้าสู่ระบบ</Text>
              <OAuthButtons intent="customer" next="/checkout" />
            </Card>
          )}

          <Card size="3">
            <Heading as="h2" size="4" mb="4">ที่อยู่จัดส่ง</Heading>
            <Flex direction="column" gap="3">
              <FormTextArea label="บ้านเลขที่ / หมู่บ้าน / ถนน" required rows={2} autoComplete="street-address" {...input("line1")} />
              <ThaiAddressFields
                value={{ province: draft.province, district: draft.district, subdistrict: draft.subdistrict, postcode: draft.postcode }}
                onChange={(a) => setDraft((d) => ({ ...d, ...a }))}
              />
              <FormTextArea label="หมายเหตุถึงร้าน (ถ้ามี)" rows={2} {...input("note")} />
            </Flex>
          </Card>

          <Card size="3">
            <Heading as="h2" size="4" mb="4">วิธีชำระเงิน</Heading>
            {methods.length === 0 ? (
              <Text size="2" color="gray">{settings ? "ยังไม่มีช่องทางชำระเงินที่เปิดใช้งาน กรุณาติดต่อร้าน" : "กำลังโหลด…"}</Text>
            ) : (
              <RadioCards.Root value={paymentMethod} onValueChange={(v) => set("paymentMethod")(v as PaymentMethod)} columns={{ initial: "1", sm: "2" }}>
                {methods.map(({ value, label, icon: Icon, badge, hint }) => (
                  <RadioCards.Item key={value} value={value}>
                    <Flex direction="column" gap="1" width="100%">
                      <Flex align="center" gap="2">
                        <Icon size={18} className="brand-icon" />
                        <Text size="2">{label}</Text>
                        {badge && <Badge color="amber" variant="soft" size="1" ml="auto">{badge}</Badge>}
                      </Flex>
                      {hint && <Text size="1" color="gray">{hint}</Text>}
                    </Flex>
                  </RadioCards.Item>
                ))}
              </RadioCards.Root>
            )}
            {settings && paymentMethod === "cod" && (
              <Text as="p" size="1" color="gray" mt="3">
                ออเดอร์จะยืนยันทันที ไม่ต้องโอนล่วงหน้า — เตรียมเงินสดให้พอดียอดเก็บปลายทางเมื่อรับสินค้า
              </Text>
            )}
            {settings && paymentMethod !== "cod" && (
              <Text as="p" size="1" color="gray" mt="3">
                หลังกดยืนยัน ระบบจะจองสินค้าไว้ให้ {settings.paymentTimeoutMin} นาที กรุณาชำระเงินและแนบสลิปภายในเวลา
              </Text>
            )}
          </Card>
        </Flex>

        <Flex direction="column" gap="3" className={styles.sticky}>
          <Card>
            <Flex direction="column" gap="3">
              {items.map((i) => (
                <Flex key={i.sku} gap="3" align="center">
                  <div className={styles.thumb}>{i.image && <Image src={i.image} alt="" fill sizes="48px" />}</div>
                  <Flex direction="column" flexGrow="1" minWidth="0">
                    <Text size="2" truncate>{i.name}</Text>
                    <Text size="1" color="gray">
                      {i.color}{i.pattern ? ` · ${i.pattern}` : ""} · {i.size} × {i.qty}
                    </Text>
                    {issues.find((x) => x.sku === i.sku) && (
                      <Text size="1" color="red">{issues.find((x) => x.sku === i.sku)!.message}</Text>
                    )}
                  </Flex>
                  <Text size="2">{formatPrice(i.price * i.qty)}</Text>
                </Flex>
              ))}
              <Button variant="ghost" size="1" asChild>
                <NextLink href="/cart">แก้ไขตะกร้า</NextLink>
              </Button>
            </Flex>
          </Card>
          <OrderSummary quote={quote} codFee={codFee}>
            {error && (
              <Callout.Root color="red" size="1">
                <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
                <Callout.Text>{error}</Callout.Text>
              </Callout.Root>
            )}
            <Button type="submit" size="3" loading={submitting} disabled={issues.length > 0 || !quote || closed || methods.length === 0}>
              {closed ? "ร้านปิดชั่วคราว" : paymentMethod === "cod" ? "ยืนยันสั่งซื้อ (เก็บเงินปลายทาง)" : "ยืนยันการสั่งซื้อ"}
            </Button>
          </OrderSummary>
        </Flex>
      </Grid>
    </form>
  );
}
