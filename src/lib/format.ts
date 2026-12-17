const thb = new Intl.NumberFormat("th-TH");

export function formatPrice(value: number) {
  return `฿${thb.format(value)}`;
}
