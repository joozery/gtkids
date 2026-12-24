"use client";

import { Text } from "@radix-ui/themes";
import { Receipt } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { dt, useAffiliateMe, useAffiliateOrders } from "../use-affiliate";
import { Notices } from "../notices";
import { OrderList } from "../order-list";
import styles from "../portal.module.css";

export function OrdersPage() {
  const me = useAffiliateMe();
  const orders = useAffiliateOrders(Boolean(me.data));
  return (
    <>
      <Notices me={me} />
      <div className={styles.card}>
        <h2><Receipt size={18} /> ออเดอร์ของฉัน</h2>
        <p>ไม่แสดงข้อมูลส่วนตัวของลูกค้า</p>
        {orders.data && <OrderList orders={orders.data.orders} />}
        {orders.data && !orders.data.orders.length && <Text as="div" size="2" color="gray" align="center" my="4">ยังไม่มีออเดอร์ — เริ่มแชร์ลิงก์ได้เลย</Text>}
        {!!orders.data?.payouts.length && (
          <>
            <Text as="div" size="2" weight="bold" mt="4" mb="1">ประวัติการรับเงิน</Text>
            {orders.data.payouts.map((p) => (
              <div key={p.id} className={styles.line}><span>{dt(p.at)} · {p.orders} ออเดอร์</span><b>{formatPrice(p.amount)}</b></div>
            ))}
          </>
        )}
      </div>
    </>
  );
}

