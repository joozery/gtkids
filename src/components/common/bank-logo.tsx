import Image from "next/image";
import { bankLogo, findBank } from "@/lib/banks";

/** โลโก้ธนาคารจากชื่อที่ร้านตั้งไว้ — ไม่รู้จักชื่อจะไม่แสดงอะไร */
export function BankLogo({ name, size = 36 }: { name?: string; size?: number }) {
  const bank = findBank(name);
  if (!bank) return null;
  return (
    <span
      aria-hidden
      style={{ display: "inline-flex", flexShrink: 0, width: size, height: size, borderRadius: size * 0.28, overflow: "hidden", background: bank.color, boxShadow: "0 0 0 1px rgb(0 0 0 / 0.06)" }}
    >
      <Image src={bankLogo(bank.key)} alt="" width={size} height={size} unoptimized />
    </span>
  );
}
