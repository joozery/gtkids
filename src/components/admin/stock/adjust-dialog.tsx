"use client";

import { useState } from "react";
import useSWR from "swr";
import { Button, Dialog, Flex, SegmentedControl, Table, Text, TextField } from "@radix-ui/themes";
import { api, swrFetcher } from "@/lib/api";
import type { StockItem } from "./types";

type Movement = { delta: number; after: number; reason: string; ref?: string; note?: string; by?: string; at: string };

const reasonLabel: Record<string, string> = {
  order: "ขาย",
  cancel: "ยกเลิกออเดอร์",
  expire: "หมดเวลาชำระ",
  adjust: "ปรับเอง",
  scan: "สแกน",
  api: "แพลตฟอร์มอื่น",
  create: "สร้างสินค้า",
};

export function AdjustDialog({
  item,
  onClose,
  onSaved,
}: {
  item: StockItem | null;
  onClose: () => void;
  onSaved: (item: StockItem) => void;
}) {
  const [mode, setMode] = useState<"add" | "remove" | "set">("add");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const { data } = useSWR<{ movements: Movement[] }>(item ? `/admin/stock/${encodeURIComponent(item.sku)}/movements` : null, swrFetcher);

  async function save() {
    if (!item) return;
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n < 0 || (mode !== "set" && n === 0)) return setError("กรุณากรอกจำนวน");
    setBusy(true);
    setError(undefined);
    try {
      const sku = encodeURIComponent(item.sku);
      const res =
        mode === "set"
          ? await api<{ item: StockItem }>(`/admin/stock/${sku}/set`, { body: { value: n, note } })
          : await api<{ item: StockItem }>(`/admin/stock/${sku}/adjust`, { body: { delta: mode === "add" ? n : -n, note } });
      onSaved(res.item);
      setValue("");
      setNote("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" });

  return (
    <Dialog.Root open={!!item} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Content maxWidth="480px">
        {item && (
          <>
            <Dialog.Title>{item.name}</Dialog.Title>
            <Dialog.Description size="2" color="gray">
              {item.color}{item.pattern ? ` · ${item.pattern}` : ""} · ไซส์ {item.size} · {item.sku}
            </Dialog.Description>
            <Text as="p" size="6" weight="bold" my="3">คงเหลือ {item.stock}</Text>

            <Flex direction="column" gap="3">
              <SegmentedControl.Root value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
                <SegmentedControl.Item value="add">รับเข้า (+)</SegmentedControl.Item>
                <SegmentedControl.Item value="remove">นำออก (−)</SegmentedControl.Item>
                <SegmentedControl.Item value="set">ตั้งค่าใหม่</SegmentedControl.Item>
              </SegmentedControl.Root>
              <TextField.Root type="number" min={0} inputMode="numeric" placeholder="จำนวน" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
              <TextField.Root placeholder="หมายเหตุ (เช่น ของเข้าล็อตใหม่, ชำรุด)" value={note} onChange={(e) => setNote(e.target.value)} />
              {error && <Text size="2" color="red">{error}</Text>}
              <Flex gap="2" justify="end">
                <Dialog.Close><Button variant="soft" color="gray">ปิด</Button></Dialog.Close>
                <Button loading={busy} onClick={save}>บันทึก</Button>
              </Flex>
            </Flex>

            <Text as="p" size="2" weight="medium" mt="4" mb="2">ประวัติล่าสุด</Text>
            <Table.Root size="1">
              <Table.Body>
                {data?.movements.map((m, i) => (
                  <Table.Row key={i}>
                    <Table.Cell><Text size="1" color="gray">{fmt(m.at)}</Text></Table.Cell>
                    <Table.Cell><Text size="1">{reasonLabel[m.reason] ?? m.reason}{m.ref ? ` ${m.ref}` : ""}{m.note ? ` · ${m.note}` : ""}</Text></Table.Cell>
                    <Table.Cell justify="end"><Text size="1" color={m.delta > 0 ? "green" : "red"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</Text></Table.Cell>
                    <Table.Cell justify="end"><Text size="1">{m.after}</Text></Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
            {data?.movements.length === 0 && <Text size="1" color="gray">ยังไม่มีประวัติ</Text>}
          </>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
