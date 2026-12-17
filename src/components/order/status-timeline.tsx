import { Flex, Text } from "@radix-ui/themes";
import { Check } from "lucide-react";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import styles from "./order.module.css";

const FLOW: OrderStatus[] = ["pending_payment", "payment_review", "paid", "packing", "shipped", "delivered"];

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

export function StatusTimeline({ status, history }: { status: OrderStatus; history: { status: OrderStatus; at: string; note?: string }[] }) {
  if (status === "cancelled" || status === "expired") {
    const last = history.at(-1);
    return (
      <Text size="2" color="red">
        {orderStatusLabel[status]}
        {last?.note ? ` — ${last.note}` : ""} ({last && fmt(last.at)})
      </Text>
    );
  }
  const current = FLOW.indexOf(status);
  return (
    <ol className={styles.timeline}>
      {FLOW.map((s, i) => {
        const at = [...history].reverse().find((h) => h.status === s)?.at;
        return (
          <li key={s} className={styles.step} data-state={i < current ? "done" : i === current ? "current" : "todo"}>
            <span className={styles.dot}>{i < current ? <Check size={12} /> : i + 1}</span>
            <Flex direction="column">
              <Text size="2" weight={i === current ? "bold" : "regular"}>{orderStatusLabel[s]}</Text>
              {at && <Text size="1" color="gray">{fmt(at)}</Text>}
            </Flex>
          </li>
        );
      })}
    </ol>
  );
}
