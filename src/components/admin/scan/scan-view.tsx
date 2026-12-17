"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Box, Button, Callout, Card, Flex, Grid, Heading, SegmentedControl, Text, TextField } from "@radix-ui/themes";
import { Camera, CameraOff, Minus, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";
import { AdminPageHeader } from "../page-header";
import type { StockItem } from "../stock/types";

type Lookup = { type: "sku"; item: StockItem } | { type: "order"; orderNo: string; status: OrderStatus };
type Log = { sku: string; name: string; delta: number; after: number; at: number };

/**
 * สแกน QR / บาร์โค้ด SKU ด้วยกล้องมือถือ หรือเครื่องสแกน USB (พิมพ์แล้ว Enter)
 * โหมด "รับเข้า" / "นำออก" ปรับสต็อกทันทีทีละ 1 · โหมด "ตรวจ" แค่ดูข้อมูล
 */
export function ScanView() {
  const [mode, setMode] = useState<"in" | "out" | "check">("in");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Lookup>();
  const [error, setError] = useState<string>();
  const [log, setLog] = useState<Log[]>([]);
  const [camera, setCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const last = useRef({ code: "", at: 0 });

  const handle = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value || busy.current) return;
      // กันสแกนซ้ำรัวๆ จากกล้อง (โค้ดเดิมภายใน 1.5 วิ)
      if (value === last.current.code && Date.now() - last.current.at < 1500) return;
      last.current = { code: value, at: Date.now() };
      busy.current = true;
      setError(undefined);
      try {
        const found = await api<Lookup>(`/admin/stock/lookup/${encodeURIComponent(value)}`);
        if (found.type === "sku" && mode !== "check") {
          const delta = mode === "in" ? 1 : -1;
          const res = await api<{ item: StockItem }>(`/admin/stock/${encodeURIComponent(found.item.sku)}/adjust`, {
            body: { delta, reason: "scan" },
          });
          setResult({ type: "sku", item: res.item });
          setLog((l) => [{ sku: res.item.sku, name: res.item.name, delta, after: res.item.stock, at: Date.now() }, ...l].slice(0, 30));
          navigator.vibrate?.(60);
        } else {
          setResult(found);
        }
      } catch (e) {
        setError((e as Error).message);
        navigator.vibrate?.([80, 60, 80]);
      } finally {
        busy.current = false;
        setCode("");
        inputRef.current?.focus();
      }
    },
    [mode],
  );

  // กล้อง (โหลดไลบรารีเฉพาะตอนเปิดใช้)
  useEffect(() => {
    if (!camera || !videoRef.current) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (res) => {
          if (res) handle(res.getText());
        });
        if (cancelled) controls.stop();
        else stop = () => controls.stop();
      } catch {
        setError("เปิดกล้องไม่ได้ — อนุญาตการใช้กล้องในเบราว์เซอร์ หรือใช้เครื่องสแกน/พิมพ์รหัสแทน");
        setCamera(false);
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [camera, handle]);

  const modeColor = mode === "in" ? "green" : mode === "out" ? "red" : "blue";

  return (
    <>
      <AdminPageHeader title="สแกน QR / SKU" subtitle="ใช้กล้องมือถือ หรือเครื่องสแกนบาร์โค้ด (ยิงแล้วกด Enter อัตโนมัติ)" />
      <Grid columns={{ initial: "1", md: "1fr 1fr" }} gap="4" align="start">
        <Card size="2">
          <Flex direction="column" gap="3">
            <SegmentedControl.Root value={mode} onValueChange={(v) => setMode(v as typeof mode)} size="2">
              <SegmentedControl.Item value="in">รับเข้า +1</SegmentedControl.Item>
              <SegmentedControl.Item value="out">นำออก −1</SegmentedControl.Item>
              <SegmentedControl.Item value="check">ตรวจสอบ</SegmentedControl.Item>
            </SegmentedControl.Root>
            <form onSubmit={(e) => { e.preventDefault(); handle(code); }}>
              <Flex gap="2">
                <Box flexGrow="1">
                  <TextField.Root ref={inputRef} size="3" autoFocus placeholder="สแกนหรือพิมพ์ SKU / เลขออเดอร์" value={code} onChange={(e) => setCode(e.target.value)} />
                </Box>
                <Button size="3" type="submit" color={modeColor}>ตกลง</Button>
              </Flex>
            </form>
            <Button variant="soft" onClick={() => setCamera((c) => !c)}>
              {camera ? <><CameraOff size={16} /> ปิดกล้อง</> : <><Camera size={16} /> ใช้กล้องสแกน</>}
            </Button>
            {camera && (
              <video ref={videoRef} muted playsInline style={{ width: "100%", borderRadius: 8, background: "#000", aspectRatio: "4 / 3", objectFit: "cover" }} />
            )}
            {error && (
              <Callout.Root color="red" size="1"><Callout.Text>{error}</Callout.Text></Callout.Root>
            )}
          </Flex>
        </Card>

        <Flex direction="column" gap="4">
          {result?.type === "sku" && (
            <Card size="2">
              <Flex gap="3" align="center">
                <Box position="relative" width="64px" height="64px" flexShrink="0" style={{ background: "var(--brand-50)", borderRadius: 8, overflow: "hidden" }}>
                  {result.item.image && <Image src={result.item.image} alt="" fill sizes="64px" style={{ objectFit: "contain" }} />}
                </Box>
                <Flex direction="column" flexGrow="1" minWidth="0">
                  <NextLink href={`/admin/products/${result.item.productId}`}><Text weight="medium">{result.item.name}</Text></NextLink>
                  <Text size="1" color="gray">{result.item.color}{result.item.pattern ? ` · ${result.item.pattern}` : ""} · ไซส์ {result.item.size} · {result.item.sku}</Text>
                </Flex>
                <Flex direction="column" align="end">
                  <Text size="1" color="gray">คงเหลือ</Text>
                  <Text size="7" weight="bold">{result.item.stock}</Text>
                </Flex>
              </Flex>
              {result.item.stock <= result.item.lowStock && <Badge color="red" mt="2">สต็อกใกล้หมด</Badge>}
            </Card>
          )}
          {result?.type === "order" && (
            <Card size="2">
              <Text size="1" color="gray">ออเดอร์</Text>
              <Heading size="5"><NextLink href={`/admin/orders/${result.orderNo}`}>{result.orderNo}</NextLink></Heading>
              <Badge mt="1">{orderStatusLabel[result.status]}</Badge>
            </Card>
          )}
          <Card size="2">
            <Heading as="h2" size="3" mb="2">รายการที่สแกน (รอบนี้)</Heading>
            {log.length === 0 && <Text size="2" color="gray">ยังไม่มี</Text>}
            <Flex direction="column" gap="1">
              {log.map((l) => (
                <Flex key={l.at} justify="between" gap="2">
                  <Text size="2" truncate>{l.name} <Text color="gray" size="1">{l.sku}</Text></Text>
                  <Flex gap="2" align="center" flexShrink="0">
                    <Badge color={l.delta > 0 ? "green" : "red"}>{l.delta > 0 ? <Plus size={10} /> : <Minus size={10} />}1</Badge>
                    <Text size="2">→ {l.after}</Text>
                  </Flex>
                </Flex>
              ))}
            </Flex>
          </Card>
        </Flex>
      </Grid>
    </>
  );
}
