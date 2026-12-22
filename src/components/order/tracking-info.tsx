"use client";

import { Button } from "@radix-ui/themes";
import { Check, Copy, Truck } from "lucide-react";
import { useState } from "react";
import styles from "./track.module.css";

/** ลิงก์เช็คพัสดุตามขนส่ง */
const carrierLinks: Record<string, (no: string) => string> = {
  "ไปรษณีย์ไทย": (no) => `https://track.thailandpost.co.th/?trackNumber=${no}`,
  "Kerry Express": (no) => `https://th.kerryexpress.com/th/track/?track=${no}`,
  "Flash Express": (no) => `https://www.flashexpress.co.th/fle/tracking?se=${no}`,
  "J&T Express": () => `https://www.jtexpress.co.th/service/track`,
  "SPX Express": () => `https://spx.co.th/`,
};

export function TrackingInfo({ shipping }: { shipping: { carrier: string; trackingNo: string; shippedAt: string } }) {
  const [copied, setCopied] = useState(false);
  const link = carrierLinks[shipping.carrier]?.(encodeURIComponent(shipping.trackingNo));
  return (
    <div className={styles.ship}>
      <span className={styles.shipIcon}><Truck size={22} aria-hidden /></span>
      <div className={styles.shipBody}>
        <small>{shipping.carrier} · เลขพัสดุ</small>
        <div className={styles.trackNo}>{shipping.trackingNo}</div>
      </div>
      <div className={styles.shipActions}>
        <Button
          size="2"
          variant="soft"
          onClick={() => {
            navigator.clipboard.writeText(shipping.trackingNo);
            setCopied(true);
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "คัดลอกแล้ว" : "คัดลอก"}
        </Button>
        {link && (
          <Button asChild size="2">
            <a href={link} target="_blank" rel="noopener noreferrer">เช็คกับขนส่ง</a>
          </Button>
        )}
      </div>
    </div>
  );
}

export const CARRIERS = Object.keys(carrierLinks);
