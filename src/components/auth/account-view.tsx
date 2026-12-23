"use client";

import { useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Badge, Button, Card, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { LogOut } from "lucide-react";
import { api, swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusText, type OrderStatus, type PaymentMethod } from "@/lib/types";
import { orderUrl } from "@/lib/my-orders";
import styles from "./auth.module.css";

type Me = {
  customer: null | {
    id: string; name: string; email: string | null; picture: string | null; providers: string[];
    profile: null | { name: string; phone: string; address: { line1: string; subdistrict: string; district: string; province: string; postcode: string } };
  };
};
type Orders = { orders: { orderNo: string; token: string; createdAt: string; status: OrderStatus; method: PaymentMethod; total: number; items: number; image: string; name: string }[] };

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
    await me.mutate({ customer: null }, { revalidate: false });
    router.replace("/");
  }

  if (!c) return null;
  const a = c.profile?.address;
  return (
    <Container size="2" px="4" py="6">
      <Flex direction="column" gap="4">
        <Card size="3">
          <Flex align="center" gap="3" wrap="wrap">
            {/* eslint-disable-next-line @next/next/no-img-element -- รูปโปรไฟล์จากผู้ให้บริการภายนอก */}
            {c.picture ? <img src={c.picture} alt="" className={styles.avatar} referrerPolicy="no-referrer" /> : <span className={styles.avatar} />}
            <Flex direction="column" style={{ flex: 1, minWidth: 160 }}>
              <Heading as="h1" size="5">{c.name}</Heading>
              <Text size="2" color="gray">{c.email ?? "เข้าสู่ระบบด้วย " + c.providers.map((p) => (p === "line" ? "LINE" : "Google")).join(", ")}</Text>
            </Flex>
            <Button variant="soft" color="gray" onClick={logout}><LogOut size={16} /> ออกจากระบบ</Button>
          </Flex>
        </Card>

        <Card size="3">
          <Heading as="h2" size="4" mb="2">ที่อยู่จัดส่งล่าสุด</Heading>
          {c.profile && a ? (
            <Text size="2" as="p">
              {c.profile.name} · {c.profile.phone}<br />
              {a.line1} {a.subdistrict} {a.district} {a.province} {a.postcode}
            </Text>
          ) : (
            <Text size="2" color="gray">ยังไม่มี — จะบันทึกให้อัตโนมัติหลังสั่งซื้อครั้งแรก เพื่อเติมในหน้าชำระเงินครั้งต่อไป</Text>
          )}
        </Card>

        <Card size="3">
          <Heading as="h2" size="4" mb="2">คำสั่งซื้อของฉัน</Heading>
          {orders.data?.orders.map((o) => (
            <NextLink key={o.orderNo} href={orderUrl(o)} className={styles.orderRow}>
              {/* eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าจาก R2 */}
              {o.image ? <img src={o.image} alt="" className={styles.thumb} /> : <span className={styles.thumb} />}
              <Flex direction="column" style={{ flex: 1, minWidth: 0 }}>
                <Text size="2" weight="medium" truncate>{o.name}{o.items > 1 ? ` และอีก ${o.items - 1} ชิ้น` : ""}</Text>
                <Text size="1" color="gray">{o.orderNo} · {new Date(o.createdAt).toLocaleDateString("th-TH", { dateStyle: "medium" })}</Text>
              </Flex>
              <Flex direction="column" align="end" gap="1">
                <Text size="2" weight="medium">{formatPrice(o.total)}</Text>
                <Badge color={orderStatusColor[o.status]} size="1">{orderStatusText(o.status, o.method)}</Badge>
              </Flex>
            </NextLink>
          ))}
          {orders.data && !orders.data.orders.length && (
            <Text size="2" color="gray">ยังไม่มีคำสั่งซื้อ — ออเดอร์ที่สั่งตอนเข้าสู่ระบบจะแสดงที่นี่ (ออเดอร์เก่าที่สั่งโดยไม่เข้าสู่ระบบ ดูได้ที่ <NextLink href="/track">ติดตามพัสดุ</NextLink>)</Text>
          )}
        </Card>
      </Flex>
    </Container>
  );
}
