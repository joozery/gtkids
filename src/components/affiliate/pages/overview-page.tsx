"use client";

import NextLink from "next/link";
import { Button, Flex, Text } from "@radix-ui/themes";
import { Clock, Landmark, Link2, Radio, Receipt, TrendingUp, Wallet } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { rateText } from "@/lib/affiliate";
import { useAffiliateMe, useAffiliateOrders } from "../use-affiliate";
import { Notices } from "../notices";
import { OrderList } from "../order-list";
import { CodeChip } from "../code-chip";
import styles from "../portal.module.css";
/** ภาพรวม — ยอดค่าคอม สถิติ ทางลัด และออเดอร์ล่าสุด */
export function OverviewPage() {
  const me = useAffiliateMe();
  const orders = useAffiliateOrders(Boolean(me.data));
  const d = me.data;
  const s = d?.stats;
  const orderCount = s ? s.pending.orders + s.approved.orders + s.paid.orders : 0;
  return (
    <>
      <Notices me={me} />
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

          <div className={styles.quick}>
            <NextLink href="/affiliate/live" className={styles.qcard} data-tone="red"><Radio size={20} /><b>ไลฟ์ขายของ</b><small>สร้างห้อง ปักตะกร้า เริ่มไลฟ์</small></NextLink>
            <NextLink href="/affiliate/links" className={styles.qcard} data-tone="blue"><Link2 size={20} /><b>สร้างลิงก์ขาย</b><small>ลิงก์ร้าน สินค้า หรือตะกร้า + QR</small></NextLink>
            <NextLink href="/affiliate/settings" className={styles.qcard} data-tone="green"><Landmark size={20} /><b>บัญชีรับค่าคอม</b><small>{d.affiliate.payout ? "บันทึกแล้ว — แก้ไขได้" : "ยังไม่ได้ตั้งค่า — ตั้งก่อนรับเงิน"}</small></NextLink>
          </div>

          <div className={styles.card}>
            <Flex justify="between" align="center">
              <h2><Receipt size={18} /> ออเดอร์ล่าสุด</h2>
              <Button asChild size="1" variant="ghost"><NextLink href="/affiliate/orders">ดูทั้งหมด</NextLink></Button>
            </Flex>
            {orders.data && <OrderList orders={orders.data.orders} limit={5} />}
            {orders.data && !orders.data.orders.length && <Text as="div" size="2" color="gray" align="center" my="4">ยังไม่มีออเดอร์ — เริ่มแชร์ลิงก์ได้เลย</Text>}
          </div>
        </>
      )}
    </>
  );
}

