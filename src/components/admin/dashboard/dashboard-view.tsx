"use client";

import NextLink from "next/link";
import { useState } from "react";
import { Badge, Box, Card, Flex, Grid, Heading, SegmentedControl, Skeleton, Table, Text } from "@radix-ui/themes";
import { AlertTriangle } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusLabel, type OrderStatus } from "@/lib/types";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import { SalesChart } from "./sales-chart";
import styles from "./dashboard.module.css";

type Dashboard = {
  days: number;
  totals: { today: number; todayOrders: number; range: number; rangeOrders: number; last7: number };
  daily: { date: string; total: number; orders: number }[];
  statusCounts: Partial<Record<OrderStatus, number>>;
  topProducts: { slug: string; name: string; qty: number; revenue: number }[];
  lowStock: { sku: string; productId: string; name: string; color: string; pattern?: string; size: string; stock: number; lowStock: number }[];
  recentOrders: { orderNo: string; customer: string; total: number; status: OrderStatus; createdAt: string }[];
};

export function DashboardView() {
  const [days, setDays] = useState("30");
  const { data } = useAdmin<Dashboard>(`/dashboard?days=${days}`, { refreshInterval: 60_000, keepPreviousData: true });
  const sc = data?.statusCounts ?? {};
  const todo = (sc.payment_review ?? 0) + (sc.paid ?? 0) + (sc.packing ?? 0);

  return (
    <>
      <AdminPageHeader
        title="ภาพรวม"
        subtitle="ยอดขายนับเฉพาะออเดอร์ที่ชำระเงินแล้ว"
        actions={
          <SegmentedControl.Root value={days} onValueChange={setDays} size="1">
            <SegmentedControl.Item value="7">7 วัน</SegmentedControl.Item>
            <SegmentedControl.Item value="30">30 วัน</SegmentedControl.Item>
            <SegmentedControl.Item value="90">90 วัน</SegmentedControl.Item>
          </SegmentedControl.Root>
        }
      />

      <Grid columns={{ initial: "2", md: "4" }} gap="3" mb="4">
        <Stat label="ยอดขายวันนี้" value={data && formatPrice(data.totals.today)} sub={data && `${data.totals.todayOrders} ออเดอร์`} />
        <Stat label={`ยอดขาย ${days} วัน`} value={data && formatPrice(data.totals.range)} sub={data && `${data.totals.rangeOrders} ออเดอร์`} />
        <Stat label="ต้องดำเนินการ" value={data && String(todo)} sub="ตรวจสลิป / แพ็ค / ส่ง" href="/admin/orders?status=payment_review" />
        <Stat label="รอชำระเงิน" value={data && String(sc.pending_payment ?? 0)} sub="สต็อกถูกจองไว้" href="/admin/orders?status=pending_payment" />
      </Grid>

      <Grid columns={{ initial: "1", lg: "3fr 2fr" }} gap="4">
        <Card size="2">
          <Heading as="h2" size="3" mb="2">ยอดขายรายวัน</Heading>
          {data ? <SalesChart daily={data.daily} days={data.days} /> : <Skeleton height="220px" />}
        </Card>

        <Card size="2">
          <Flex align="center" gap="2" mb="3">
            <AlertTriangle size={16} color="var(--red-9)" />
            <Heading as="h2" size="3">สินค้าใกล้หมด</Heading>
            {data && data.lowStock.length > 0 && <Badge color="red">{data.lowStock.length}</Badge>}
          </Flex>
          {data?.lowStock.length === 0 && <Text size="2" color="gray">สต็อกเพียงพอทุกรายการ</Text>}
          <Flex direction="column" gap="2">
            {data?.lowStock.slice(0, 8).map((v) => (
              <Flex key={v.sku} justify="between" gap="2">
                <NextLink href={`/admin/products/${v.productId}`} style={{ minWidth: 0 }}>
                  <Text size="2" truncate as="p">{v.name}</Text>
                  <Text size="1" color="gray">{v.color}{v.pattern ? ` · ${v.pattern}` : ""} · {v.size} · {v.sku}</Text>
                </NextLink>
                <Badge color={v.stock <= 0 ? "red" : "amber"}>{v.stock <= 0 ? "หมด" : `เหลือ ${v.stock}`}</Badge>
              </Flex>
            ))}
          </Flex>
          {data && data.lowStock.length > 0 && (
            <Text as="p" size="1" mt="3"><NextLink href="/admin/stock?low=1">ดูทั้งหมด →</NextLink></Text>
          )}
        </Card>

        <Card size="2">
          <Heading as="h2" size="3" mb="3">ออเดอร์ล่าสุด</Heading>
          <Table.Root size="1">
            <Table.Body>
              {data?.recentOrders.map((o) => (
                <Table.Row key={o.orderNo}>
                  <Table.Cell><NextLink href={`/admin/orders/${o.orderNo}`}>{o.orderNo}</NextLink></Table.Cell>
                  <Table.Cell><Text truncate>{o.customer}</Text></Table.Cell>
                  <Table.Cell justify="end">{formatPrice(o.total)}</Table.Cell>
                  <Table.Cell justify="end"><Badge color={orderStatusColor[o.status]}>{orderStatusLabel[o.status]}</Badge></Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
          {data?.recentOrders.length === 0 && <Text size="2" color="gray">ยังไม่มีออเดอร์</Text>}
        </Card>

        <Card size="2">
          <Heading as="h2" size="3" mb="3">สินค้าขายดี ({days} วัน)</Heading>
          {data?.topProducts.length === 0 && <Text size="2" color="gray">ยังไม่มียอดขาย</Text>}
          <Flex direction="column" gap="2">
            {data?.topProducts.map((p, i) => (
              <Flex key={p.slug} justify="between" gap="2">
                <Text size="2" truncate>{i + 1}. {p.name}</Text>
                <Text size="2" color="gray" style={{ whiteSpace: "nowrap" }}>{p.qty} ชิ้น · {formatPrice(p.revenue)}</Text>
              </Flex>
            ))}
          </Flex>
        </Card>
      </Grid>
    </>
  );
}

function Stat({ label, value, sub, href }: { label: string; value?: string; sub?: string; href?: string }) {
  const body = (
    <Card size="2" className={styles.stat}>
      <Text as="p" size="1" color="gray">{label}</Text>
      <Skeleton loading={value === undefined}>
        <Text as="p" size="6" weight="bold" className="brand-text">{value ?? "0"}</Text>
      </Skeleton>
      {sub && <Text as="p" size="1" color="gray">{sub}</Text>}
    </Card>
  );
  return href ? <NextLink href={href} style={{ textDecoration: "none", color: "inherit" }}>{body}</NextLink> : <Box>{body}</Box>;
}
