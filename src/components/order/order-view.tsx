"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import { Badge, Button, Callout, Card, Flex, Grid, Heading, Separator, Text } from "@radix-ui/themes";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { saveMyOrder } from "@/lib/my-orders";
import { orderStatusColor, orderStatusLabel } from "@/lib/types";
import type { CustomerOrder } from "@/server/services/orders";
import { StatusTimeline } from "./status-timeline";
import { TrackingInfo } from "./tracking-info";
import { PaymentPanel, type PaymentInfo } from "./payment-panel";
import styles from "./order.module.css";

type Res = { order: CustomerOrder; payment?: PaymentInfo };

export function OrderView({ orderNo }: { orderNo: string }) {
  const token = useSearchParams().get("t") ?? "";
  const { data, error, mutate } = useSWR<Res>(
    token ? `/orders/${orderNo}?t=${encodeURIComponent(token)}` : null,
    swrFetcher,
    { refreshInterval: 20_000 },
  );

  // เปิดจากลิงก์ที่แชร์มา → จำไว้ในเครื่องนี้ด้วย
  useEffect(() => {
    if (data) saveMyOrder({ orderNo, token, createdAt: data.order.createdAt });
  }, [data, orderNo, token]);

  if (!token || error) {
    return (
      <Callout.Root color="red">
        <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
        <Callout.Text>
          ไม่พบคำสั่งซื้อ หรือลิงก์ไม่ถูกต้อง — ตรวจสอบสถานะได้ที่ <NextLink href="/track">ติดตามพัสดุ</NextLink>
        </Callout.Text>
      </Callout.Root>
    );
  }
  if (!data) return <Text color="gray">กำลังโหลด…</Text>;

  const { order, payment } = data;
  const fmt = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

  return (
    <Grid columns={{ initial: "1", md: "1fr 340px" }} gap="5" align="start">
      <Flex direction="column" gap="4">
        <Card size="3">
          <Flex justify="between" align="start" gap="3" wrap="wrap">
            <Flex direction="column" gap="1">
              <Text size="1" color="gray">เลขคำสั่งซื้อ</Text>
              <Heading size="6" className="brand-text">{order.orderNo}</Heading>
              <Text size="1" color="gray">สั่งเมื่อ {fmt(order.createdAt)}</Text>
            </Flex>
            <Badge size="2" color={orderStatusColor[order.status]}>{orderStatusLabel[order.status]}</Badge>
          </Flex>
          {order.status === "pending_payment" && order.history.length === 1 && (
            <Callout.Root color="green" size="1" mt="4">
              <Callout.Icon><CheckCircle2 size={16} /></Callout.Icon>
              <Callout.Text>สั่งซื้อสำเร็จ! กรุณาชำระเงินและแนบสลิปภายในเวลาที่กำหนด — บันทึกลิงก์หน้านี้ไว้เพื่อติดตามคำสั่งซื้อ</Callout.Text>
            </Callout.Root>
          )}
        </Card>

        {payment && (order.status === "pending_payment" || order.status === "payment_review") && (
          <PaymentPanel order={order} payment={payment} token={token} onChange={() => mutate()} />
        )}

        {order.shipping && <TrackingInfo shipping={order.shipping} />}

        <Card size="3">
          <Heading as="h2" size="4" mb="4">สถานะคำสั่งซื้อ</Heading>
          <StatusTimeline status={order.status} history={order.history} />
          {order.history.at(-1)?.note && order.status === "pending_payment" && order.history.length > 1 && (
            <Text as="p" size="2" color="red" mt="3">หมายเหตุจากร้าน: {order.history.at(-1)!.note}</Text>
          )}
        </Card>
      </Flex>

      <Flex direction="column" gap="4">
        <Card>
          <Flex direction="column" gap="3">
            {order.items.map((i) => (
              <Flex key={i.sku} gap="3" align="center">
                <div className={styles.thumb}>{i.image && <Image src={i.image} alt="" fill sizes="56px" />}</div>
                <Flex direction="column" flexGrow="1" minWidth="0">
                  <Text size="2" truncate>{i.name}</Text>
                  <Text size="1" color="gray">
                    {i.color}{i.pattern ? ` · ${i.pattern}` : ""} · {i.size} × {i.qty}
                  </Text>
                </Flex>
                <Text size="2">{formatPrice(i.price * i.qty)}</Text>
              </Flex>
            ))}
            <Separator size="4" />
            <Flex justify="between"><Text size="2" color="gray">ยอดรวมสินค้า</Text><Text size="2">{formatPrice(order.subtotal)}</Text></Flex>
            <Flex justify="between"><Text size="2" color="gray">ค่าจัดส่ง</Text><Text size="2">{order.shippingFee ? formatPrice(order.shippingFee) : "ฟรี"}</Text></Flex>
            <Flex justify="between" align="baseline">
              <Text size="3" weight="medium">ยอดสุทธิ</Text>
              <Text size="5" weight="bold" className="brand-text">{formatPrice(order.total)}</Text>
            </Flex>
          </Flex>
        </Card>
        <Card>
          <Flex direction="column" gap="1">
            <Text size="2" weight="medium">จัดส่งถึง</Text>
            <Text size="2">{order.customer.name} · {order.customer.phone}</Text>
            <Text size="2" color="gray">
              {order.address.line1} ต.{order.address.subdistrict} อ.{order.address.district} จ.{order.address.province} {order.address.postcode}
            </Text>
          </Flex>
        </Card>
        <Button variant="soft" asChild>
          <NextLink href="/products">เลือกซื้อสินค้าต่อ</NextLink>
        </Button>
      </Flex>
    </Grid>
  );
}
