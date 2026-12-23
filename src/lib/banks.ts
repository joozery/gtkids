/** ธนาคารที่ใช้รับโอนในไทย — โลโก้จาก public/banks-logo-master (Opn Payments) */
export type Bank = { key: string; name: string; color: string };

export const BANKS: Bank[] = [
  { key: "kbank", name: "กสิกรไทย", color: "#138f2d" },
  { key: "scb", name: "ไทยพาณิชย์", color: "#4e2e7f" },
  { key: "bbl", name: "กรุงเทพ", color: "#1e4598" },
  { key: "ktb", name: "กรุงไทย", color: "#1ba5e1" },
  { key: "bay", name: "กรุงศรีอยุธยา", color: "#fec43b" },
  { key: "ttb", name: "ทหารไทยธนชาต (ttb)", color: "#1279be" },
  { key: "gsb", name: "ออมสิน", color: "#eb198d" },
  { key: "baac", name: "ธ.ก.ส.", color: "#4b9b1d" },
  { key: "ghb", name: "อาคารสงเคราะห์", color: "#f57d23" },
  { key: "kk", name: "เกียรตินาคินภัทร", color: "#199cc5" },
  { key: "cimb", name: "ซีไอเอ็มบี ไทย", color: "#7e2f36" },
  { key: "uob", name: "ยูโอบี", color: "#0b3979" },
  { key: "tisco", name: "ทิสโก้", color: "#12549f" },
  { key: "lhb", name: "แลนด์ แอนด์ เฮ้าส์", color: "#6d6e71" },
  { key: "tcrb", name: "ไทยเครดิต", color: "#0a4ab3" },
  { key: "icbc", name: "ไอซีบีซี (ไทย)", color: "#c50f1c" },
  { key: "sc", name: "สแตนดาร์ดชาร์เตอร์ด (ไทย)", color: "#0f6ea1" },
  { key: "ibank", name: "อิสลามแห่งประเทศไทย", color: "#184615" },
  { key: "citi", name: "ซิตี้แบงก์", color: "#1583c7" },
  { key: "hsbc", name: "เอชเอสบีซี", color: "#fd0d1b" },
];

export const bankLogo = (key: string) => `/banks-logo-master/th/${key}.svg`;

/** หาธนาคารจากชื่อที่บันทึกไว้ (รองรับข้อความที่พิมพ์เองแบบเดิม เช่น “ธนาคารกสิกรไทย”, “KBank”) */
export function findBank(text?: string): Bank | undefined {
  const t = text?.trim().toLowerCase();
  if (!t) return undefined;
  return (
    BANKS.find((b) => b.name.toLowerCase() === t || b.key === t) ??
    BANKS.find((b) => t.includes(b.name.replace(/\s*\(.*\)/, "").toLowerCase()) || t.includes(b.key)) ??
    (/ธนชาต|tmb/.test(t) ? BANKS.find((b) => b.key === "ttb") : /ธกส|baac/.test(t) ? BANKS.find((b) => b.key === "baac") : undefined)
  );
}
