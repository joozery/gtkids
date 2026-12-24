"use client";

import { Radio } from "lucide-react";
import { LiveStudio } from "@/components/live/live-studio";
import { useAffiliateMe } from "../use-affiliate";
import { Notices } from "../notices";
import styles from "../portal.module.css";

export function LivePage() {
  const me = useAffiliateMe();
  return (
    <>
      <Notices me={me} />
      <div className={styles.card}>
        <h2><Radio size={18} /> ไลฟ์ขายของ</h2>
        <p>ผู้ชมที่เข้าห้องไลฟ์ของคุณแล้วสั่งซื้อ จะนับเป็นค่าคอมของคุณอัตโนมัติ</p>
        <LiveStudio base="/affiliate/lives" />
      </div>
    </>
  );
}

