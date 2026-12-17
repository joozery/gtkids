const TZ = "Asia/Bangkok";

/** ส่วนประกอบวันเวลาในเขตเวลาไทย */
export function bangkokParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    yy: get("year"),
    mm: get("month"),
    dd: get("day"),
    hhmm: `${get("hour") === "24" ? "00" : get("hour")}:${get("minute")}`,
    weekday: weekdays.indexOf(get("weekday")),
  };
}

/** YYYY-MM-DD ตามเวลาไทย (ใช้จัดกลุ่มยอดขายรายวัน) */
export function bangkokDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
}

export const TIMEZONE = TZ;
