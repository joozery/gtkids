"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  AlertDialog,
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Flex,
  Grid,
  Heading,
  Select,
  Separator,
  Text,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, Printer } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusLabel, orderStatusText, type OrderItem, type OrderStatus } from "@/lib/types";
import { CARRIERS } from "@/components/order/tracking-info";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";

type SlipCheck = {
  status: "valid" | "invalid" | "error";
  message: string;
  code?: string;
  transRef?: string;
  amount?: number;
  paidAt?: string;
  senderName?: string;
  receiverName?: string;
  checkedAt: string;
};

type AdminOrder = {
  orderNo: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  codFee?: number;
  total: number;
  customer: { name: string; phone: string; contact: { type: string; value: string } };
  address: { line1: string; subdistrict: string; district: string; province: string; postcode: string };
  note?: string;
  payment: { method: "promptpay" | "bank" | "cod"; slipKey?: string; slipUploadedAt?: string; confirmedAt?: string; confirmedBy?: string; slipCheck?: SlipCheck };
  expiresAt?: string;
  shipping?: { carrier: string; trackingNo: string; shippedAt: string };
  history: { status: OrderStatus; at: string; by?: string; note?: string }[];
  createdAt: string;
};

const fmt = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
const contactLabel: Record<string, string> = { line: "LINE", facebook: "Facebook", phone: "โทร", other: "อื่นๆ" };

export function OrderDetail() {
  const { orderNo } = useParams<{ orderNo: string }>();
  const { data, mutate } = useAdmin<{ order: AdminOrder; slipUrl?: string }>(`/orders/${orderNo}`);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [carrier, setCarrier] = useState(CARRIERS[0]);
  const [tracking, setTracking] = useState("");

  if (!data) return <Text color="gray">กำลังโหลด…</Text>;
  const { order: o, slipUrl } = data;

  async function act(action: string, body: object = {}) {
    setBusy(action);
    setError(undefined);
    try {
      await api(`/admin/orders/${orderNo}/${action}`, { body });
      await mutate();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  }

  const canShip = ["paid", "packing", "shipped"].includes(o.status);
  const canCancel = ["pending_payment", "payment_review", "paid", "packing"].includes(o.status);

  return (
    <>
      <AdminPageHeader
        title={`ออเดอร์ ${o.orderNo}`}
        subtitle={`สั่งเมื่อ ${fmt(o.createdAt)}`}
        actions={
          <>
            <Badge size="3" color={orderStatusColor[o.status]}>{orderStatusText(o.status, o.payment.method)}</Badge>
            <Button variant="soft" asChild>
              <a href={`/admin/print/orders/${o.orderNo}`} target="_blank" rel="noopener noreferrer">
                <Printer size={16} /> พิมพ์ใบปะหน้า
              </a>
            </Button>
          </>
        }
      />

      {error && (
        <Callout.Root color="red" mb="3">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      <Grid columns={{ initial: "1", md: "3fr 2fr" }} gap="4" align="start">
        <Flex direction="column" gap="4">
          {/* การชำระเงิน */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">การชำระเงิน — {o.payment.method === "promptpay" ? "พร้อมเพย์" : o.payment.method === "cod" ? "เก็บเงินปลายทาง (COD)" : "โอนธนาคาร"}</Heading>
            {o.status === "pending_payment" && o.expiresAt && (
              <Text as="p" size="2" color="amber" mb="2">รอลูกค้าชำระเงิน (หมดเวลา {fmt(o.expiresAt)} — ระบบจะคืนสต็อกอัตโนมัติ)</Text>
            )}
            {o.payment.method === "cod" ? (
              <Flex direction="column" gap="1">
                <Text size="2">
                  ยอดที่ต้องเก็บจากลูกค้าตอนส่งของ <b>{formatPrice(o.total)}</b>
                  {!!o.codFee && <> (รวมค่าธรรมเนียม COD {formatPrice(o.codFee)})</>}
                </Text>
                <Text size="1" color="gray">ไม่ต้องรอสลิป — แพ็คและส่งได้เลย ใบปะหน้าจะพิมพ์ยอดเก็บปลายทางให้ขนส่ง</Text>
              </Flex>
            ) : slipUrl ? (
              <Flex direction={{ initial: "column", sm: "row" }} gap="3">
                <a href={slipUrl} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed URL, short-lived */}
                  <img src={slipUrl} alt="สลิปการโอนเงิน" style={{ width: 220, maxWidth: "100%", borderRadius: 8, border: "1px solid var(--gray-a5)" }} />
                </a>
                <Flex direction="column" gap="2">
                  <Text size="2">ยอดที่ต้องชำระ <b>{formatPrice(o.total)}</b></Text>
                  {o.payment.slipUploadedAt && <Text size="1" color="gray">แนบเมื่อ {fmt(o.payment.slipUploadedAt)}</Text>}
                  {o.payment.slipCheck && <SlipCheckResult check={o.payment.slipCheck} />}
                  {o.status === "payment_review" && (
                    <Flex gap="2" wrap="wrap">
                      <Button color="green" loading={busy === "confirm-payment"} onClick={() => act("confirm-payment")}>ยืนยันการชำระเงิน</Button>
                      <Button variant="soft" color="gray" loading={busy === "recheck-slip"} onClick={() => act("recheck-slip")}>ตรวจสลิปอีกครั้ง</Button>
                      <ReasonDialog
                        trigger={<Button color="red" variant="soft">สลิปไม่ถูกต้อง</Button>}
                        title="แจ้งลูกค้าว่าสลิปไม่ถูกต้อง"
                        description="ลูกค้าจะต้องแนบสลิปใหม่ และระบบจะเริ่มนับเวลาชำระเงินใหม่"
                        confirm="ส่งกลับให้ลูกค้า"
                        onConfirm={(note) => act("reject-slip", { note })}
                      />
                    </Flex>
                  )}
                </Flex>
              </Flex>
            ) : (
              <Text size="2" color="gray">ยังไม่ได้แนบสลิป</Text>
            )}
            {o.payment.confirmedAt && (
              <Text as="p" size="2" color="green" mt="2">ยืนยันแล้วเมื่อ {fmt(o.payment.confirmedAt)} โดย {o.payment.confirmedBy}</Text>
            )}
            {o.status === "pending_payment" && o.payment.method !== "cod" && (
              <Box mt="3">
                <Button variant="soft" size="1" loading={busy === "confirm-payment"} onClick={() => act("confirm-payment")}>
                  ยืนยันว่าได้รับเงินแล้ว (ไม่มีสลิป)
                </Button>
              </Box>
            )}
          </Card>

          {/* การจัดส่ง */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">การจัดส่ง</Heading>
            {o.shipping && (
              <Text as="p" size="2" mb="3">
                {o.shipping.carrier}: <b>{o.shipping.trackingNo}</b> (ส่งเมื่อ {fmt(o.shipping.shippedAt)})
              </Text>
            )}
            {o.status === "paid" && (
              <Button mb="3" variant="soft" loading={busy === "packing"} onClick={() => act("packing")}>เริ่มแพ็คสินค้า</Button>
            )}
            {canShip ? (
              <Flex gap="2" wrap="wrap" align="end">
                <Select.Root value={carrier} onValueChange={setCarrier}>
                  <Select.Trigger />
                  <Select.Content>
                    {[...CARRIERS, "อื่นๆ"].map((c) => <Select.Item key={c} value={c}>{c}</Select.Item>)}
                  </Select.Content>
                </Select.Root>
                <Box flexGrow="1" minWidth="180px">
                  <TextField.Root placeholder="เลขพัสดุ" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                </Box>
                <Button loading={busy === "ship"} onClick={() => act("ship", { carrier, trackingNo: tracking })}>
                  {o.status === "shipped" ? "แก้ไขเลขพัสดุ" : "บันทึกการจัดส่ง"}
                </Button>
              </Flex>
            ) : (
              !o.shipping && <Text size="2" color="gray">จัดส่งได้หลังยืนยันการชำระเงิน</Text>
            )}
            {o.status === "shipped" && (
              <Button mt="3" variant="soft" color="green" loading={busy === "delivered"} onClick={() => act("delivered")}>ลูกค้าได้รับสินค้าแล้ว</Button>
            )}
          </Card>

          {/* ประวัติ */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">ประวัติ</Heading>
            <Flex direction="column" gap="2">
              {[...o.history].reverse().map((h, i) => (
                <Flex key={i} gap="3" justify="between">
                  <Text size="2">
                    <Badge color={orderStatusColor[h.status]} mr="2">{orderStatusLabel[h.status]}</Badge>
                    {h.note}
                  </Text>
                  <Text size="1" color="gray" style={{ whiteSpace: "nowrap" }}>{fmt(h.at)}{h.by ? ` · ${h.by}` : ""}</Text>
                </Flex>
              ))}
            </Flex>
          </Card>

          {canCancel && (
            <Box>
              <ReasonDialog
                trigger={<Button color="red" variant="ghost">ยกเลิกออเดอร์</Button>}
                title={`ยกเลิกออเดอร์ ${o.orderNo}?`}
                description="สินค้าจะถูกคืนเข้าสต็อก ถ้าลูกค้าชำระเงินแล้วต้องคืนเงินเอง"
                confirm="ยกเลิกออเดอร์"
                onConfirm={(note) => act("cancel", { note })}
              />
            </Box>
          )}
        </Flex>

        <Flex direction="column" gap="4">
          <Card size="2">
            <Heading as="h2" size="3" mb="3">สินค้า</Heading>
            <Flex direction="column" gap="3">
              {o.items.map((i) => (
                <Flex key={i.sku} gap="3" align="center">
                  <Box position="relative" width="48px" height="48px" flexShrink="0" style={{ background: "var(--brand-50)", borderRadius: 6, overflow: "hidden" }}>
                    {i.image && <Image src={i.image} alt="" fill sizes="48px" style={{ objectFit: "contain" }} />}
                  </Box>
                  <Flex direction="column" flexGrow="1" minWidth="0">
                    <Text size="2" truncate>{i.name}</Text>
                    <Text size="1" color="gray">{i.color}{i.pattern ? ` · ${i.pattern}` : ""} · {i.size} · {i.sku}</Text>
                  </Flex>
                  <Text size="2" style={{ whiteSpace: "nowrap" }}>× {i.qty}</Text>
                </Flex>
              ))}
              <Separator size="4" />
              <Flex justify="between"><Text size="2" color="gray">สินค้า</Text><Text size="2">{formatPrice(o.subtotal)}</Text></Flex>
              <Flex justify="between"><Text size="2" color="gray">ค่าส่ง</Text><Text size="2">{formatPrice(o.shippingFee)}</Text></Flex>
              {!!o.codFee && <Flex justify="between"><Text size="2" color="gray">ค่าธรรมเนียม COD</Text><Text size="2">{formatPrice(o.codFee)}</Text></Flex>}
              <Flex justify="between"><Text weight="bold">{o.payment.method === "cod" ? "เก็บปลายทาง" : "สุทธิ"}</Text><Text weight="bold" className="brand-text">{formatPrice(o.total)}</Text></Flex>
            </Flex>
          </Card>
          <Card size="2">
            <Heading as="h2" size="3" mb="2">ลูกค้า</Heading>
            <Text as="p" size="2">{o.customer.name}</Text>
            <Text as="p" size="2"><a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></Text>
            <Text as="p" size="2" color="gray">{contactLabel[o.customer.contact.type]}: {o.customer.contact.value}</Text>
            <Separator size="4" my="3" />
            <Text as="p" size="2" weight="medium">ที่อยู่จัดส่ง</Text>
            <Text as="p" size="2" color="gray">
              {o.address.line1} ต.{o.address.subdistrict} อ.{o.address.district} จ.{o.address.province} {o.address.postcode}
            </Text>
            {o.note && (
              <>
                <Separator size="4" my="3" />
                <Text as="p" size="2" weight="medium">หมายเหตุจากลูกค้า</Text>
                <Text as="p" size="2" color="gray">{o.note}</Text>
              </>
            )}
          </Card>
          <Button variant="ghost" asChild><NextLink href="/admin/orders">← กลับไปรายการออเดอร์</NextLink></Button>
        </Flex>
      </Grid>
    </>
  );
}

function ReasonDialog({
  trigger,
  title,
  description,
  confirm,
  onConfirm,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  confirm: string;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>{title}</AlertDialog.Title>
        <AlertDialog.Description size="2">{description}</AlertDialog.Description>
        <TextField.Root mt="3" placeholder="เหตุผล (ลูกค้าจะเห็น)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Flex gap="2" mt="4" justify="end">
          <AlertDialog.Cancel><Button variant="soft" color="gray">ยกเลิก</Button></AlertDialog.Cancel>
          <AlertDialog.Action><Button color="red" onClick={() => onConfirm(note)}>{confirm}</Button></AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** ผลตรวจสลิปอัตโนมัติ (Slip2Go) */
function SlipCheckResult({ check }: { check: SlipCheck }) {
  const color = check.status === "valid" ? "green" : check.status === "invalid" ? "red" : "amber";
  const title = check.status === "valid" ? "ตรวจสลิปผ่าน" : check.status === "invalid" ? "สลิปไม่ผ่านการตรวจ" : "ตรวจสลิปอัตโนมัติไม่ได้";
  return (
    <Callout.Root color={color} size="1">
      <Callout.Text>
        <b>{title}</b> — {check.message}
        {(check.amount !== undefined || check.senderName || check.receiverName || check.transRef) && (
          <>
            <br />
            {check.amount !== undefined && <>ยอดในสลิป {formatPrice(check.amount)} · </>}
            {check.senderName && <>ผู้โอน {check.senderName} · </>}
            {check.receiverName && <>ผู้รับ {check.receiverName} · </>}
            {check.transRef && <>อ้างอิง {check.transRef}</>}
          </>
        )}
      </Callout.Text>
    </Callout.Root>
  );
}
