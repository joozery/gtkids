"use client";

import { useState } from "react";
import { Box, Button, Flex, Table, Text } from "@radix-ui/themes";
import { formatPrice } from "@/lib/format";
import styles from "./dashboard.module.css";

type Day = { date: string; total: number; orders: number };

/** เติมวันที่ไม่มียอดขายให้เป็น 0 จะได้เห็นช่องว่างจริง */
function fillDays(daily: Day[], days: number): Day[] {
  const map = new Map(daily.map((d) => [d.date, d]));
  const out: Day[] = [];
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" });
  for (let i = days - 1; i >= 0; i--) {
    const key = fmt.format(new Date(Date.now() - i * 86_400_000));
    out.push(map.get(key) ?? { date: key, total: 0, orders: 0 });
  }
  return out;
}

const label = (iso: string) => new Date(`${iso}T00:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });

/** กราฟแท่งยอดขายรายวัน (series เดียว) + มุมมองตาราง */
export function SalesChart({ daily, days }: { daily: Day[]; days: number }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const data = fillDays(daily, days);
  const max = Math.max(1, ...data.map((d) => d.total));
  const peak = data.reduce((a, b) => (b.total > a.total ? b : a), data[0]);
  const ticks = [max, max / 2, 0];

  return (
    <Box>
      <Flex justify="end" gap="1" mb="2">
        <Button size="1" variant={view === "chart" ? "soft" : "ghost"} onClick={() => setView("chart")}>กราฟ</Button>
        <Button size="1" variant={view === "table" ? "soft" : "ghost"} onClick={() => setView("table")}>ตาราง</Button>
      </Flex>
      {view === "chart" ? (
        <div className={styles.chart} role="img" aria-label={`ยอดขายรายวัน ${days} วันล่าสุด สูงสุด ${formatPrice(peak.total)} วันที่ ${label(peak.date)}`}>
          <div className={styles.yAxis} aria-hidden>
            {ticks.map((t) => (
              <span key={t}>{t >= 1000 ? `${Math.round(t / 100) / 10}k` : Math.round(t)}</span>
            ))}
          </div>
          <div className={styles.plot}>
            <div className={styles.grid} aria-hidden>
              <span /><span /><span />
            </div>
            <div className={styles.bars}>
              {data.map((d) => (
                <div key={d.date} className={styles.slot} tabIndex={0} aria-label={`${label(d.date)}: ${formatPrice(d.total)} (${d.orders} ออเดอร์)`}>
                  <div className={styles.bar} style={{ height: `${(d.total / max) * 100}%` }} />
                  <div className={styles.tip} role="tooltip">
                    <b>{label(d.date)}</b>
                    <span>{formatPrice(d.total)}</span>
                    <span>{d.orders} ออเดอร์</span>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.xAxis} aria-hidden>
              <span>{label(data[0].date)}</span>
              <span>{label(data.at(-1)!.date)}</span>
            </div>
          </div>
        </div>
      ) : (
        <Box style={{ maxHeight: 260, overflow: "auto" }}>
          <Table.Root size="1">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>วันที่</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">ยอดขาย</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">ออเดอร์</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {[...data].reverse().map((d) => (
                <Table.Row key={d.date}>
                  <Table.Cell>{label(d.date)}</Table.Cell>
                  <Table.Cell justify="end">{formatPrice(d.total)}</Table.Cell>
                  <Table.Cell justify="end">{d.orders}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Box>
      )}
      {peak.total > 0 && view === "chart" && (
        <Text as="p" size="1" color="gray" mt="2">
          วันที่ขายดีที่สุด: {label(peak.date)} — {formatPrice(peak.total)}
        </Text>
      )}
    </Box>
  );
}
