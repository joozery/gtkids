import type { SVGProps } from "react";
// ไอคอนแบรนด์จาก thesvg.org — import ทีละไฟล์ ให้ bundle มีเฉพาะที่ใช้
import Facebook from "@thesvg/react/facebook";
import Instagram from "@thesvg/react/instagram";
import Line from "@thesvg/react/line";
import Messenger from "@thesvg/react/messenger";
import Meta from "@thesvg/react/meta";

export type BrandId = "line" | "facebook" | "instagram" | "messenger" | "meta";

const ICONS = { line: Line, facebook: Facebook, instagram: Instagram, messenger: Messenger, meta: Meta };

type Props = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  id: BrandId;
  /** "brand" = สีแบรนด์จริง, "mono" = ใช้สีตัวอักษร (currentColor) */
  tone?: "brand" | "mono";
  size?: number;
};

export function BrandIcon({ id, tone = "brand", size = 18, ...props }: Props) {
  const Icon = ICONS[id];
  return <Icon variant={tone === "mono" ? "mono" : "default"} width={size} height={size} aria-hidden {...props} />;
}
