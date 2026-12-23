"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import { Button, Callout, Text } from "@radix-ui/themes";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { saveMyOrder } from "@/lib/my-orders";
import { orderStatusText, type OrderStatus } from "@/lib/types";
import type { CustomerOrder } from "@/server/services/orders";
import { TrackStepper } from "./track-stepper";
import { TrackingInfo } from "./tracking-info";
import { PaymentPanel, type PaymentInfo } from "./payment-panel";
import styles from "./order-page.module.css";

const TONE: Record<OrderStatus, "wait" | "ok" | "bad" | "info"> = {
  pending_payment: "wait", payment_review: "info", paid: "ok", packing: "info", shipped: "info", delivered: "ok", cancelled: "bad", expired: "bad",
};
const HEADLINE: Partial<Record<OrderStatus, string>> = {
  pending_payment: "กรุณาชำระเงินและแนบสลิปภายในเวลาที่กำหนด",
  payment_review: "ได้รับสลิปแล้ว ร้านกำลังตรวจสอบการชำระเงิน",
  paid: "ชำระเงินเรียบร้อย ร้านกำลังเตรียมสินค้า",
  packing: "ร้านกำลังแพ็คสินค้าให้คุณ",
  shipped: "สินค้าส่งออกแล้ว ติดตามพัสดุได้ด้านล่าง",
  delivered: "จัดส่งสำเร็จ ขอบคุณที่อุดหนุนนะคะ 💙",
};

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

  const cod = order.paymentMethod === "cod";
  const isNew = order.history.length === 1 && (order.status === "pending_payment" || (cod && order.status === "paid"));
  const headline = isNew
    ? "สั่งซื้อสำเร็จ! บันทึกลิงก์หน้านี้ไว้เพื่อติดตามคำสั่งซื้อ"
    : cod && order.status === "paid"
      ? "ร้านยืนยันออเดอร์แล้ว กำลังเตรียมสินค้า — เตรียมเงินสดไว้จ่ายตอนรับของ"
      : HEADLINE[order.status];
  const note = order.history.at(-1)?.note;

  return (
    <>
      <header className={styles.hero}>
        <div className={styles.heroRow}>
          <div>
            <div className={styles.eyebrow}>เลขคำสั่งซื้อ</div>
            <h1 className={styles.orderNo}>{order.orderNo}</h1>
            <div className={styles.when}>สั่งเมื่อ {fmt(order.createdAt)}</div>
          </div>
          <span className={styles.pill} data-tone={TONE[order.status]}>{orderStatusText(order.status, order.paymentMethod)}</span>
        </div>
        {headline && (
          <p className={styles.notice}>
            {isNew && <CheckCircle2 size={18} aria-hidden style={{ flexShrink: 0, color: "var(--green-11)" }} />}
            <span>{headline}</span>
          </p>
        )}
      </header>

      <div className={styles.layout}>
        <div className={styles.col}>
          {payment && (order.status === "pending_payment" || order.status === "payment_review") && (
            <div className={styles.payCard}>
              <PaymentPanel order={order} payment={payment} token={token} onChange={() => mutate()} />
            </div>
          )}

          {cod && ["paid", "packing", "shipped"].includes(order.status) && (
            <section className={styles.card}>
              <h2>ชำระเงินปลายทาง</h2>
              <p style={{ margin: "8px 0 0", lineHeight: 1.6 }}>
                ชำระเงินสด <b>{formatPrice(order.total)}</b> กับพนักงานขนส่งเมื่อได้รับสินค้า
                {order.codFee > 0 && <> (รวมค่าธรรมเนียมเก็บเงินปลายทาง {formatPrice(order.codFee)})</>}
              </p>
            </section>
          )}

          {order.shipping && <TrackingInfo shipping={order.shipping} />}

          <section className={styles.card}>
            <h2>สถานะคำสั่งซื้อ</h2>
            <div className={styles.stepWrap}>
              <TrackStepper status={order.status} history={order.history} cod={cod} />
            </div>
            {note && order.status === "pending_payment" && order.history.length > 1 && (
              <p className={styles.remark}>หมายเหตุจากร้าน: {note}</p>
            )}
          </section>
        </div>

        <aside className={`${styles.col} ${styles.side}`}>
          <section className={styles.card}>
            <h2>รายการสินค้า</h2>
            <ul className={styles.items}>
              {order.items.map((i) => (
                <li key={i.sku} className={styles.item}>
                  <div className={styles.thumb}>
                    {i.image && <Image src={i.image} alt="" fill sizes="60px" />}
                    <span className={styles.qty}>×{i.qty}</span>
                  </div>
                  <div className={styles.itemInfo}>
                    <b>{i.name}</b>
                    <small>{i.color}{i.pattern ? ` · ${i.pattern}` : ""} · ไซส์ {i.size}</small>
                  </div>
                  <Text size="2" weight="medium">{formatPrice(i.price * i.qty)}</Text>
                </li>
              ))}
            </ul>
            <div className={styles.sum}>
              <div><span>ยอดรวมสินค้า</span><span>{formatPrice(order.subtotal)}</span></div>
              <div><span>ค่าจัดส่ง</span><span>{order.shippingFee ? formatPrice(order.shippingFee) : "ฟรี"}</span></div>
              {order.codFee > 0 && <div><span>ค่าธรรมเนียมเก็บเงินปลายทาง</span><span>{formatPrice(order.codFee)}</span></div>}
              <div className={styles.total}><span>{order.paymentMethod === "cod" ? "ยอดเก็บปลายทาง" : "ยอดสุทธิ"}</span><b>{formatPrice(order.total)}</b></div>
            </div>
          </section>

          <section className={styles.card}>
            <h2>จัดส่งถึง</h2>
            <div className={styles.addr}>
              <b>{order.customer.name}</b> · {order.customer.phone}
              <br />
              {order.address.line1} ต.{order.address.subdistrict} อ.{order.address.district} จ.{order.address.province} {order.address.postcode}
            </div>
          </section>

          <Button variant="soft" size="3" asChild>
            <NextLink href="/products">เลือกซื้อสินค้าต่อ</NextLink>
          </Button>
        </aside>
      </div>
    </>
  );
}
