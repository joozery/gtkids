"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Callout } from "@radix-ui/themes";
import { AlertCircle, PackageSearch, Phone, Receipt, Search, Truck } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { getMyOrders, orderUrl, type MyOrder } from "@/lib/my-orders";
import { orderStatusColor, orderStatusLabel, type OrderStatus } from "@/lib/types";
import { FormField } from "@/components/ui/form-field";
import { TrackStepper } from "./track-stepper";
import { TrackingInfo } from "./tracking-info";
import styles from "./track.module.css";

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
    <>
      <section className={styles.hero}>
        <div className={styles.heroHead}>
          <span className={styles.heroIcon}><PackageSearch size={26} aria-hidden /></span>
          <div>
            <h1>ติดตามพัสดุ</h1>
            <p>เช็คสถานะคำสั่งซื้อและเลขพัสดุได้ตลอดเวลา</p>
          </div>
        </div>
        <form onSubmit={submit} className={styles.form}>
          <FormField label="เลขคำสั่งซื้อ" required placeholder="เช่น GT261218001" size="3" value={orderNo} onChange={(e) => setOrderNo(e.target.value.toUpperCase())} />
          <FormField label="เบอร์โทรที่ใช้สั่งซื้อ" required type="tel" inputMode="tel" size="3" placeholder="08x-xxx-xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button type="submit" size="3" loading={loading}><Search size={16} aria-hidden /> ตรวจสอบสถานะ</Button>
        </form>
      </section>

      <ul className={styles.hints}>
        <li><Receipt size={18} aria-hidden /> เลขคำสั่งซื้อดูได้จากหน้าสั่งซื้อสำเร็จ</li>
        <li><Phone size={18} aria-hidden /> ใช้เบอร์เดียวกับตอนสั่งซื้อ</li>
        <li><Truck size={18} aria-hidden /> มีเลขพัสดุหลังร้านจัดส่งแล้ว</li>
      </ul>

      {error && (
        <Callout.Root color="red" mt="4">
          <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {result && (
        <section className={styles.result} aria-live="polite">
          <div className={styles.resultHead}>
            <div>
              <small>เลขคำสั่งซื้อ</small>
              <p className={styles.orderNo}>{result.orderNo}</p>
              <span className={styles.meta}>{result.itemCount} ชิ้น · {formatPrice(result.total)}</span>
            </div>
            <Badge size="3" color={orderStatusColor[result.status]}>{orderStatusLabel[result.status]}</Badge>
          </div>
          <TrackStepper status={result.status} history={result.history} />
          {result.shipping && <TrackingInfo shipping={result.shipping} />}
        </section>
      )}

      {mine.length > 0 && (
        <section className={styles.mine}>
          <h2>คำสั่งซื้อจากเครื่องนี้</h2>
          <div className={styles.chips}>
            {mine.map((o) => (
              <NextLink key={o.orderNo} href={orderUrl(o)} className={styles.chip}>{o.orderNo}</NextLink>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
