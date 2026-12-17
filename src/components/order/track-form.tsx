"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Callout, Card, Flex, Heading, Text } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { getMyOrders, orderUrl, type MyOrder } from "@/lib/my-orders";
import { orderStatusColor, orderStatusLabel, type OrderStatus } from "@/lib/types";
import { FormField } from "@/components/ui/form-field";
import { StatusTimeline } from "./status-timeline";
import { TrackingInfo } from "./tracking-info";

type TrackResult = {
  orderNo: string;
  status: OrderStatus;
  total: number;
  itemCount: number;
  shipping?: { carrier: string; trackingNo: string; shippedAt: string };
  history: { status: OrderStatus; at: string; note?: string }[];
  createdAt: string;
};

export function TrackForm() {
  // ?no= มาจากฟอร์มติดตามที่ footer
  const params = useSearchParams();
  const [orderNo, setOrderNo] = useState(() => (params.get("no") ?? "").trim().toUpperCase());
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<TrackResult>();
  const [mine, setMine] = useState<MyOrder[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read local order history once
    setMine(getMyOrders().slice(0, 5));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      setResult(await api<TrackResult>("/track", { body: { orderNo, phone } }));
    } catch (err) {
      setResult(undefined);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Flex direction="column" gap="4">
      <Card size="3">
        <form onSubmit={submit}>
          <Flex direction="column" gap="3">
            <FormField label="เลขคำสั่งซื้อ" required placeholder="เช่น GT261218001" value={orderNo} onChange={(e) => setOrderNo(e.target.value.toUpperCase())} />
            <FormField label="เบอร์โทรที่ใช้สั่งซื้อ" required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Button type="submit" size="3" loading={loading}>ตรวจสอบสถานะ</Button>
          </Flex>
        </form>
      </Card>

      {error && (
        <Callout.Root color="red">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {result && (
        <>
          <Card size="3">
            <Flex justify="between" align="center" mb="4" gap="3" wrap="wrap">
              <Flex direction="column">
                <Heading size="5" className="brand-text">{result.orderNo}</Heading>
                <Text size="1" color="gray">{result.itemCount} ชิ้น · {formatPrice(result.total)}</Text>
              </Flex>
              <Badge size="2" color={orderStatusColor[result.status]}>{orderStatusLabel[result.status]}</Badge>
            </Flex>
            <StatusTimeline status={result.status} history={result.history} />
          </Card>
          {result.shipping && <TrackingInfo shipping={result.shipping} />}
        </>
      )}

      {mine.length > 0 && (
        <Card>
          <Text as="p" size="2" weight="medium" mb="2">คำสั่งซื้อจากเครื่องนี้</Text>
          <Flex direction="column" gap="1">
            {mine.map((o) => (
              <NextLink key={o.orderNo} href={orderUrl(o)}>{o.orderNo}</NextLink>
            ))}
          </Flex>
        </Card>
      )}
    </Flex>
  );
}
