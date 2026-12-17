"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Callout, Card, Flex, Grid, Heading, RadioCards, Select, Text } from "@radix-ui/themes";
import { AlertCircle, Landmark, QrCode } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { saveMyOrder, orderUrl } from "@/lib/my-orders";
import { useLocalStorage } from "@/lib/use-local-storage";
import type { ContactChannel, PaymentMethod } from "@/lib/types";
import { useCart, useCartActions } from "@/providers/cart-provider";
import { useStoreSettings } from "@/providers/store-status";
import { FormField, FormTextArea } from "@/components/ui/form-field";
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
  ].filter(Boolean) as { value: PaymentMethod; label: string; icon: typeof QrCode }[];
  const paymentMethod = methods.some((m) => m.value === draft.paymentMethod) ? draft.paymentMethod : methods[0]?.value;
  const closed = settings && !settings.storeOpen;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentMethod) return setError("ยังไม่มีช่องทางชำระเงินที่เปิดใช้งาน กรุณาติดต่อร้าน");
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

          <Card size="3">
            <Heading as="h2" size="4" mb="4">ที่อยู่จัดส่ง</Heading>
            <Flex direction="column" gap="3">
              <FormTextArea label="บ้านเลขที่ / หมู่บ้าน / ถนน" required rows={2} autoComplete="street-address" {...input("line1")} />
              <Grid columns={{ initial: "1", sm: "2" }} gap="3">
                <FormField label="ตำบล / แขวง" required {...input("subdistrict")} />
                <FormField label="อำเภอ / เขต" required {...input("district")} />
                <FormField label="จังหวัด" required autoComplete="address-level1" {...input("province")} />
                <FormField label="รหัสไปรษณีย์" required inputMode="numeric" maxLength={5} autoComplete="postal-code" {...input("postcode")} />
              </Grid>
              <FormTextArea label="หมายเหตุถึงร้าน (ถ้ามี)" rows={2} {...input("note")} />
            </Flex>
          </Card>

          <Card size="3">
            <Heading as="h2" size="4" mb="4">วิธีชำระเงิน</Heading>
            {methods.length === 0 ? (
              <Text size="2" color="gray">{settings ? "ยังไม่มีช่องทางชำระเงินที่เปิดใช้งาน กรุณาติดต่อร้าน" : "กำลังโหลด…"}</Text>
            ) : (
              <RadioCards.Root value={paymentMethod} onValueChange={(v) => set("paymentMethod")(v as PaymentMethod)} columns={{ initial: "1", sm: "2" }}>
                {methods.map(({ value, label, icon: Icon }) => (
                  <RadioCards.Item key={value} value={value}>
                    <Flex align="center" gap="2">
                      <Icon size={18} className="brand-icon" />
                      <Text size="2">{label}</Text>
                    </Flex>
                  </RadioCards.Item>
                ))}
              </RadioCards.Root>
            )}
            {settings && (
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
          <OrderSummary quote={quote}>
            {error && (
              <Callout.Root color="red" size="1">
                <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
                <Callout.Text>{error}</Callout.Text>
              </Callout.Root>
            )}
            <Button type="submit" size="3" loading={submitting} disabled={issues.length > 0 || !quote || closed || methods.length === 0}>
              {closed ? "ร้านปิดชั่วคราว" : "ยืนยันการสั่งซื้อ"}
            </Button>
          </OrderSummary>
        </Flex>
      </Grid>
    </form>
  );
}
