import { Truck } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import styles from "./home.module.css";

export async function PromoBanner() {
  const { freeShippingMin } = await getStoreContent();
  return (
    <aside className={styles.promo}>
      <Truck size={26} aria-hidden />
      <strong>ส่งฟรี</strong> เมื่อช้อปครบ {freeShippingMin} บาท
    </aside>
  );
}
