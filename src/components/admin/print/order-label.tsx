"use client";

import { useParams } from "next/navigation";
import { Button, Flex, SegmentedControl, Text } from "@radix-ui/themes";
import { Printer } from "lucide-react";
import { useState } from "react";
import { formatPrice } from "@/lib/format";
import type { OrderItem } from "@/lib/types";
import { useAdmin } from "../use-admin";
import styles from "./print.module.css";

type PrintData = {
  order: {
    orderNo: string;
    items: OrderItem[];
    total: number;
    codFee?: number;
    payment: { method: string };
    customer: { name: string; phone: string };
    address: { line1: string; subdistrict: string; district: string; province: string; postcode: string };
    note?: string;
    createdAt: string;
  };
  sender: { name: string; phone: string; address: string };
  qrSvg: string;
};

/** ใบปะหน้ากล่อง + รายการสินค้า (ขนาด 100×150 มม. หรือ A4) */
export function OrderLabel() {
  const { orderNo } = useParams<{ orderNo: string }>();
  const { data, error } = useAdmin<PrintData>(`/orders/${orderNo}/print`);
  const [size, setSize] = useState<"label" | "a4">("label");

  if (error) return <Text color="red" m="4">{error.message}</Text>;
  if (!data) return <Text color="gray" m="4">กำลังโหลด…</Text>;
  const { order: o, sender, qrSvg } = data;

  return (
    <div className={styles.page} data-size={size}>
      <style>{`@page { size: ${size === "label" ? "100mm 150mm" : "A4"}; margin: ${size === "label" ? "4mm" : "12mm"}; }`}</style>
      <Flex className={styles.toolbar} gap="3" align="center" wrap="wrap">
        <SegmentedControl.Root value={size} onValueChange={(v) => setSize(v as "label" | "a4")} size="1">
          <SegmentedControl.Item value="label">ใบปะหน้า 100×150</SegmentedControl.Item>
          <SegmentedControl.Item value="a4">A4</SegmentedControl.Item>
        </SegmentedControl.Root>
        <Button onClick={() => window.print()}>
          <Printer size={16} /> พิมพ์
        </Button>
      </Flex>

      <article className={styles.label}>
        <header className={styles.labelHead}>
          <div>
            <div className={styles.small}>ผู้ส่ง</div>
            <div className={styles.bold}>{sender.name}</div>
            {sender.phone && <div>โทร {sender.phone}</div>}
            {sender.address && <div className={styles.small}>{sender.address}</div>}
          </div>
          <div className={styles.qr} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        </header>

        <section className={styles.to}>
          <div className={styles.small}>ผู้รับ</div>
          <div className={styles.toName}>{o.customer.name}</div>
          <div className={styles.toPhone}>โทร {o.customer.phone}</div>
          <div>
            {o.address.line1} ต.{o.address.subdistrict} อ.{o.address.district}
          </div>
          <div>
            จ.{o.address.province} <span className={styles.postcode}>{o.address.postcode}</span>
          </div>
        </section>

        <section className={styles.items}>
          <div className={styles.itemsHead}>
            <span className={styles.bold}>{o.orderNo}</span>
            <span>{new Date(o.createdAt).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok" })}</span>
          </div>
          <table>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.sku}>
                  <td>
                    {i.name}
                    <div className={styles.small}>
                      {i.color}{i.pattern ? ` · ${i.pattern}` : ""} · {i.size} · {i.sku}
                    </div>
                  </td>
                  <td className={styles.qty}>×{i.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={styles.itemsFoot}>
            <span>{o.items.reduce((n, i) => n + i.qty, 0)} ชิ้น</span>
            {o.payment.method === "cod" ? (
              <b className={styles.cod}>เก็บเงินปลายทาง {formatPrice(o.total)}</b>
            ) : (
              <span>ชำระแล้ว {formatPrice(o.total)}</span>
            )}
          </div>
          {o.note && <div className={styles.small}>หมายเหตุ: {o.note}</div>}
        </section>
      </article>
    </div>
  );
}
