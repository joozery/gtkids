export const site = {
  name: "GT Kids",
  tagline: "Kids Fashion • Happy Every Day",
  slogan: "แฟชั่นเด็กที่พ่อแม่ไว้วางใจ",
  description: "GT Kids แฟชั่นเสื้อผ้าเด็ก น่ารัก ใส่สบาย ทุกวันให้เป็นวันที่ดีของน้อง",
} as const;

export const mainLinks = [
  { href: "/", label: "หน้าแรก" },
  { href: "/products", label: "สินค้าทั้งหมด" },
  { href: "/size-guide", label: "ตารางไซส์" },
  { href: "/track", label: "ติดตามพัสดุ" },
] as const;

export const helpLinks = [
  { href: "/faq", label: "คำถามที่พบบ่อย" },
  { href: "/about", label: "เกี่ยวกับเรา" },
  { href: "/contact", label: "ติดต่อเรา" },
] as const;

export type SocialId = "line" | "facebook" | "tiktok";

export type Social = {
  id: SocialId;
  label: string;
  handle: string;
  /** ลิงก์ไปยังช่องทาง — ไม่ใส่ = แสดงเป็นข้อความเฉยๆ */
  href?: string;
};

export const socials: Social[] = [
  { id: "line", label: "LINE", handle: "@gtkids", href: "https://line.me/R/ti/p/@gtkids" },
  { id: "facebook", label: "Facebook", handle: "GT Kids" }, // TODO: ใส่ URL เพจจริง
  { id: "tiktok", label: "TikTok", handle: "@gtkids", href: "https://www.tiktok.com/@gtkids" },
];
