"use client";

import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Button, Flex, Text } from "@radix-ui/themes";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import styles from "./print.module.css";

type Label = { sku: string; name: string; color: string; pattern?: string; size: string; price: number; qrSvg: string };

/** ป้าย QR ของ SKU (แปะถุง/ชั้นวาง) — สแกนในหน้า "สแกน" เพื่อเพิ่ม/ลดสต็อก */
export function SkuLabels() {
  const params = useSearchParams();
  const skus = (params.get("skus") ?? "").split(",").filter(Boolean);
  const copies = Math.min(50, Math.max(1, Number(params.get("copies")) || 1));
  const { data, error } = useSWR(skus.length ? ["labels", skus.join(",")] : null, () =>
    api<{ labels: Label[] }>("/admin/stock/labels", { body: { skus } }),
  );

  if (!skus.length) return <Text m="4">ไม่ได้เลือก SKU</Text>;
  if (error) return <Text color="red" m="4">{(error as Error).message}</Text>;
  if (!data) return <Text color="gray" m="4">กำลังโหลด…</Text>;

  const labels = data.labels.flatMap((l) => Array.from({ length: copies }, () => l));
  return (
    <div className={styles.page}>
      <style>{"@page { size: A4; margin: 8mm; }"}</style>
      <Flex className={styles.toolbar} gap="3" align="center">
        <Text size="2">{labels.length} ป้าย</Text>
        <Button onClick={() => window.print()}>
          <Printer size={16} /> พิมพ์
        </Button>
      </Flex>
      <div className={styles.skuGrid}>
        {labels.map((l, i) => (
          <div key={`${l.sku}-${i}`} className={styles.skuLabel}>
            <div className={styles.skuQr} dangerouslySetInnerHTML={{ __html: l.qrSvg }} />
            <div className={styles.skuText}>
              <div className={styles.bold}>{l.name}</div>
              <div>{l.color}{l.pattern ? ` · ${l.pattern}` : ""} · ไซส์ {l.size}</div>
              <div className={styles.mono}>{l.sku}</div>
              <div>{formatPrice(l.price)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
