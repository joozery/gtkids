/** คำสั่งซื้อที่ลูกค้าสั่งจากเครื่องนี้ (เก็บ token ไว้เปิดดูได้อีก) */
export type MyOrder = { orderNo: string; token: string; createdAt: string };

const KEY = "gtkids-orders";

export function getMyOrders(): MyOrder[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveMyOrder(o: MyOrder) {
  const list = [o, ...getMyOrders().filter((x) => x.orderNo !== o.orderNo)].slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(list));
}

export const orderUrl = (o: Pick<MyOrder, "orderNo" | "token">) => `/orders/${o.orderNo}?t=${encodeURIComponent(o.token)}`;
