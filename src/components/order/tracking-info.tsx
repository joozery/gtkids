"use client";

import { Button, Card, Code, Flex, Text } from "@radix-ui/themes";
import { Copy, Truck } from "lucide-react";
import { useState } from "react";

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
    <Card>
      <Flex direction="column" gap="2">
        <Flex align="center" gap="2">
          <Truck size={18} className="brand-icon" />
          <Text size="2" weight="medium">ข้อมูลการจัดส่ง</Text>
        </Flex>
        <Text size="2" color="gray">ขนส่ง: {shipping.carrier}</Text>
        <Flex align="center" gap="2" wrap="wrap">
          <Text size="2" color="gray">เลขพัสดุ:</Text>
          <Code size="3">{shipping.trackingNo}</Code>
          <Button
            size="1"
            variant="soft"
            onClick={() => {
              navigator.clipboard.writeText(shipping.trackingNo);
              setCopied(true);
            }}
          >
            <Copy size={12} /> {copied ? "คัดลอกแล้ว" : "คัดลอก"}
          </Button>
        </Flex>
        {link && (
          <Button asChild size="2" variant="outline" mt="1">
            <a href={link} target="_blank" rel="noopener noreferrer">เช็คสถานะกับขนส่ง</a>
          </Button>
        )}
      </Flex>
    </Card>
  );
}

export const CARRIERS = Object.keys(carrierLinks);
