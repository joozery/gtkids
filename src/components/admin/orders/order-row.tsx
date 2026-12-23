import Image from "next/image";
import NextLink from "next/link";
import { Badge } from "@radix-ui/themes";
import { Banknote, ChevronRight, Landmark, MessageCircle, Phone, QrCode, Timer, Truck } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { orderStatusColor, orderStatusText } from "@/lib/types";
import { contactLabel, minutesLeft, nextAction, timeOf, type OrderRow as Row } from "./order-utils";
import styles from "./orders.module.css";

export function OrderRow({ o, now }: { o: Row; now: number }) {
  const left = minutesLeft(o.expiresAt, now);
  const action = nextAction[o.status];

  return (
    <NextLink href={`/admin/orders/${o.orderNo}`} className={styles.row} data-status={o.status}>
      {/* สินค้า */}
      <span className={styles.thumbs} aria-hidden>
        {o.items.slice(0, 3).map((i, k) => (
          <span key={k} className={styles.thumb}>
            {i.image && <Image src={i.image} alt="" fill sizes="40px" />}
          </span>
        ))}
      </span>

      {/* เลขออเดอร์ + เวลา */}
      <span className={styles.ident}>
        <span className={styles.orderNo}>{o.orderNo}</span>
        <span className={styles.meta}>
          {timeOf(o.createdAt)} · {o.itemCount} ชิ้น
        </span>
        <span className={styles.itemsText}>
          {o.items.map((i) => `${i.name} (${i.size})`).join(", ")}
        </span>
      </span>

      {/* ลูกค้า */}
      <span className={styles.customer}>
        <span className={styles.customerName}>{o.customer}</span>
        <span className={styles.meta}>
          <Phone size={11} aria-hidden /> {o.phone}
        </span>
        {o.contact?.value && (
          <span className={styles.meta}>
            <MessageCircle size={11} aria-hidden /> {contactLabel[o.contact.type]}: {o.contact.value}
          </span>
        )}
      </span>

      {/* ยอด + วิธีชำระ */}
      <span className={styles.amount}>
        <b>{formatPrice(o.total)}</b>
        <span className={styles.meta}>
          {o.paymentMethod === "promptpay" ? <QrCode size={11} aria-hidden /> : o.paymentMethod === "cod" ? <Banknote size={11} aria-hidden /> : <Landmark size={11} aria-hidden />}
          {o.paymentMethod === "promptpay" ? "พร้อมเพย์" : o.paymentMethod === "cod" ? "เก็บเงินปลายทาง" : "โอนธนาคาร"}
        </span>
      </span>

      {/* สถานะ + สิ่งที่ต้องทำ */}
      <span className={styles.state}>
        <Badge color={orderStatusColor[o.status]} variant="soft" radius="full">{orderStatusText(o.status, o.paymentMethod)}</Badge>
        {o.status === "pending_payment" && left !== undefined && (
          <span className={styles.timer} data-urgent={left <= 10}>
            <Timer size={12} aria-hidden /> {left > 0 ? `เหลือ ${left} นาที` : "กำลังหมดเวลา"}
          </span>
        )}
        {o.trackingNo && (
          <span className={styles.meta}>
            <Truck size={12} aria-hidden /> {o.carrier} {o.trackingNo}
          </span>
        )}
        {action && <span className={styles.action}>{action} →</span>}
      </span>

      <ChevronRight size={18} className={styles.chevron} aria-hidden />
    </NextLink>
  );
}
