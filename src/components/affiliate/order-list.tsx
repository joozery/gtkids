"use client";

import { Badge } from "@radix-ui/themes";
import { formatPrice } from "@/lib/format";
import { commissionColor, commissionLabel } from "@/lib/affiliate";
import { dt, type Orders } from "./use-affiliate";
import styles from "./portal.module.css";

export function OrderList({ orders, limit }: { orders: Orders["orders"]; limit?: number }) {
  return (
    <div className={styles.orders}>
      {orders.slice(0, limit).map((o) => (
        <div key={o.orderNo} className={styles.order}>
          <div className={styles.oMain}>
            <span className={styles.mono}>{o.orderNo}</span>
            <small>{dt(o.createdAt)} · {o.items} ชิ้น</small>
          </div>
          <div className={styles.oAmt}>
            <small>ยอดสินค้า {formatPrice(o.subtotal)}</small>
            <b>+{formatPrice(o.commission)}</b>
          </div>
          <Badge color={commissionColor[o.state]} size="1">{commissionLabel[o.state]}</Badge>
        </div>
      ))}
    </div>
  );
}

