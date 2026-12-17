import type { SVGProps } from "react";
// Individual imports keep only these three icons in the bundle.
import Facebook from "@thesvg/react/facebook";
import Line from "@thesvg/react/line";
import Tiktok from "@thesvg/react/tiktok";
import type { SocialId } from "@/lib/site";

type Props = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  id: SocialId;
  /** "brand" = สีแบรนด์จริง, "mono" = ใช้สีตัวอักษร (currentColor) */
  tone?: "brand" | "mono";
  size?: number;
};

export function SocialIcon({ id, tone = "brand", size = 18, ...props }: Props) {
  const common = { width: size, height: size, "aria-hidden": true, ...props } as const;
  const variant = tone === "mono" ? "mono" : "default";
  switch (id) {
    case "line":
      return <Line variant={variant} {...common} />;
    case "facebook":
      return <Facebook variant={variant} {...common} />;
    case "tiktok":
      return <Tiktok variant={variant} {...common} />;
  }
}
