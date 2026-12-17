"use client";

import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Code,
  Flex,
  Grid,
  Heading,
  IconButton,
  Switch,
  Text,
  TextField,
} from "@radix-ui/themes";
import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { FormField, FormTextArea } from "@/components/ui/form-field";
import { useAdmin, type AdminUser } from "../use-admin";
import { AdminPageHeader } from "../page-header";
import type { AdminSettings } from "./types";

const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

export function SettingsForm() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, mutate } = useAdmin<{ settings: AdminSettings }>("/settings");
  const [s, setS] = useState<AdminSettings>();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [newKey, setNewKey] = useState<string>();
  const owner = me?.user.role === "owner";

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- copy server settings into the editable form
    if (data && !s) setS(data.settings);
  }, [data, s]);

  if (!s) return <Text color="gray">กำลังโหลด…</Text>;

  const up = (patch: Partial<AdminSettings>) => setS({ ...s, ...patch });
  const n = (v: string) => Math.max(0, Math.round(Number(v)) || 0);

  async function save() {
    setSaving(true);
    setMsg(undefined);
    try {
      const { closedMessage, schedule, shippingFee, freeShippingMin, paymentTimeoutMin, lowStockDefault, payment, sender, sizeChart, faq } = s!;
      const body = { closedMessage, schedule, shippingFee, freeShippingMin, paymentTimeoutMin, lowStockDefault, payment, sender, sizeChart, faq };
      const res = await api<{ settings: AdminSettings }>("/admin/settings", { method: "PUT", body });
      setS(res.settings);
      mutate(res, false);
      setMsg({ ok: true, text: "บันทึกแล้ว" });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function run(fn: () => Promise<unknown>, okText: string) {
    setMsg(undefined);
    try {
      await fn();
      setMsg({ ok: true, text: okText });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  const sc = s.sizeChart;

  return (
    <>
      <AdminPageHeader
        title="ตั้งค่าร้าน"
        subtitle={owner ? undefined : "เฉพาะเจ้าของร้านที่แก้ไขได้"}
        actions={owner && <Button loading={saving} onClick={save}>บันทึกการตั้งค่า</Button>}
      />

      {msg && (
        <Callout.Root color={msg.ok ? "green" : "red"} mb="3">
          <Callout.Icon>{msg.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}</Callout.Icon>
          <Callout.Text>{msg.text}</Callout.Text>
        </Callout.Root>
      )}

      <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
        <Grid columns={{ initial: "1", lg: "2" }} gap="4" align="start">
          {/* เปิด/ปิดร้าน */}
          <Card size="2">
            <Heading as="h2" size="3" mb="1">เปิด–ปิดร้าน</Heading>
            <Text as="p" size="2" mb="3" color={s.status.open ? "green" : "red"}>
              ตอนนี้: {s.status.open ? "เปิดรับคำสั่งซื้อ" : `ปิด — ${s.status.message}`}
            </Text>
            <Text as="p" size="1" color="gray" mb="3">สวิตช์เปิด/ปิดด่วนอยู่ที่แถบด้านบน · ตั้งเวลาเปิด-ปิดอัตโนมัติได้ด้านล่าง</Text>
            <Flex direction="column" gap="3">
              <FormTextArea label="ข้อความเมื่อร้านปิด" rows={2} value={s.closedMessage} onChange={(e) => up({ closedMessage: e.target.value })} />
              <Text as="label" size="2">
                <Flex gap="2" align="center">
                  <Switch checked={s.schedule.enabled} onCheckedChange={(v) => up({ schedule: { ...s.schedule, enabled: v } })} />
                  เปิด-ปิดตามเวลา (เวลาไทย)
                </Flex>
              </Text>
              {s.schedule.enabled &&
                s.schedule.days.map((d, i) => (
                  <Flex key={i} gap="2" align="center" wrap="wrap">
                    <Text size="2" style={{ width: 72 }}>{DAYS[i]}</Text>
                    <Switch
                      size="1"
                      checked={!d.closed}
                      onCheckedChange={(v) => up({ schedule: { ...s.schedule, days: s.schedule.days.map((x, j) => (j === i ? { ...x, closed: !v } : x)) } })}
                    />
                    {d.closed ? (
                      <Text size="2" color="gray">หยุด</Text>
                    ) : (
                      <>
                        <TextField.Root size="1" type="time" value={d.open} onChange={(e) => up({ schedule: { ...s.schedule, days: s.schedule.days.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)) } })} />
                        <Text size="1">–</Text>
                        <TextField.Root size="1" type="time" value={d.close} onChange={(e) => up({ schedule: { ...s.schedule, days: s.schedule.days.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)) } })} />
                      </>
                    )}
                  </Flex>
                ))}
            </Flex>
          </Card>

          {/* ค่าส่ง / เวลา / สต็อก */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">การสั่งซื้อ</Heading>
            <Grid columns="2" gap="3">
              <FormField label="ค่าจัดส่ง (บาท)" type="number" min={0} value={String(s.shippingFee)} onChange={(e) => up({ shippingFee: n(e.target.value) })} />
              <FormField label="ส่งฟรีเมื่อซื้อครบ (0 = ไม่มี)" type="number" min={0} value={String(s.freeShippingMin)} onChange={(e) => up({ freeShippingMin: n(e.target.value) })} />
              <FormField label="เวลาชำระเงิน (นาที)" type="number" min={5} value={String(s.paymentTimeoutMin)} onChange={(e) => up({ paymentTimeoutMin: n(e.target.value) })} />
              <FormField label="เตือนสต็อกใกล้หมดเมื่อเหลือ" type="number" min={0} value={String(s.lowStockDefault)} onChange={(e) => up({ lowStockDefault: n(e.target.value) })} />
            </Grid>
            <Text as="p" size="1" color="gray" mt="2">
              ถ้าลูกค้าไม่ชำระภายในเวลา ระบบยกเลิกออเดอร์และคืนสต็อกอัตโนมัติ
            </Text>
          </Card>

          {/* ช่องทางชำระเงิน */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">ช่องทางชำระเงิน</Heading>
            <Flex direction="column" gap="3">
              <Text as="label" size="2" weight="medium">
                <Flex gap="2" align="center">
                  <Switch checked={s.payment.promptpay.enabled} onCheckedChange={(v) => up({ payment: { ...s.payment, promptpay: { ...s.payment.promptpay, enabled: v } } })} />
                  พร้อมเพย์ (QR ใส่ยอดอัตโนมัติ)
                </Flex>
              </Text>
              {s.payment.promptpay.enabled && (
                <Grid columns="2" gap="3">
                  <FormField label="เบอร์ / เลขบัตร ปชช." value={s.payment.promptpay.id} onChange={(e) => up({ payment: { ...s.payment, promptpay: { ...s.payment.promptpay, id: e.target.value } } })} />
                  <FormField label="ชื่อบัญชี" value={s.payment.promptpay.name} onChange={(e) => up({ payment: { ...s.payment, promptpay: { ...s.payment.promptpay, name: e.target.value } } })} />
                </Grid>
              )}
              <Text as="label" size="2" weight="medium">
                <Flex gap="2" align="center">
                  <Switch checked={s.payment.bank.enabled} onCheckedChange={(v) => up({ payment: { ...s.payment, bank: { ...s.payment.bank, enabled: v } } })} />
                  โอนผ่านบัญชีธนาคาร
                </Flex>
              </Text>
              {s.payment.bank.enabled && (
                <Grid columns={{ initial: "1", sm: "3" }} gap="3">
                  <FormField label="ธนาคาร" value={s.payment.bank.bankName} onChange={(e) => up({ payment: { ...s.payment, bank: { ...s.payment.bank, bankName: e.target.value } } })} />
                  <FormField label="ชื่อบัญชี" value={s.payment.bank.accountName} onChange={(e) => up({ payment: { ...s.payment, bank: { ...s.payment.bank, accountName: e.target.value } } })} />
                  <FormField label="เลขบัญชี" value={s.payment.bank.accountNo} onChange={(e) => up({ payment: { ...s.payment, bank: { ...s.payment.bank, accountNo: e.target.value } } })} />
                </Grid>
              )}
            </Flex>
          </Card>

          {/* ผู้ส่ง */}
          <Card size="2">
            <Heading as="h2" size="3" mb="3">ข้อมูลผู้ส่ง (บนใบปะหน้า)</Heading>
            <Flex direction="column" gap="3">
              <Grid columns="2" gap="3">
                <FormField label="ชื่อร้าน / ผู้ส่ง" value={s.sender.name} onChange={(e) => up({ sender: { ...s.sender, name: e.target.value } })} />
                <FormField label="เบอร์โทร" value={s.sender.phone} onChange={(e) => up({ sender: { ...s.sender, phone: e.target.value } })} />
              </Grid>
              <FormTextArea label="ที่อยู่" rows={2} value={s.sender.address} onChange={(e) => up({ sender: { ...s.sender, address: e.target.value } })} />
            </Flex>
          </Card>

          {/* ตารางไซส์ */}
          <Card size="2">
            <Flex justify="between" align="center" mb="3">
              <Heading as="h2" size="3">ตารางเทียบไซส์</Heading>
              <Flex gap="2">
                <Button size="1" variant="soft" onClick={() => up({ sizeChart: { ...sc, columns: [...sc.columns, ""], rows: sc.rows.map((r) => [...r, ""]) } })} disabled={sc.columns.length >= 8}>+ คอลัมน์</Button>
                <Button size="1" variant="soft" onClick={() => up({ sizeChart: { ...sc, rows: [...sc.rows, sc.columns.map(() => "")] } })}>+ แถว</Button>
              </Flex>
            </Flex>
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {sc.columns.map((c, i) => (
                      <th key={i} style={{ padding: 2 }}>
                        <Flex gap="1">
                          <TextField.Root size="1" value={c} style={{ width: 96, fontWeight: 600 }} onChange={(e) => up({ sizeChart: { ...sc, columns: sc.columns.map((x, j) => (j === i ? e.target.value : x)) } })} />
                          {sc.columns.length > 1 && (
                            <IconButton size="1" variant="ghost" color="red" aria-label="ลบคอลัมน์" onClick={() => up({ sizeChart: { ...sc, columns: sc.columns.filter((_, j) => j !== i), rows: sc.rows.map((r) => r.filter((_, j) => j !== i)) } })}>
                              <Trash2 size={12} />
                            </IconButton>
                          )}
                        </Flex>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sc.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) => (
                        <td key={ci} style={{ padding: 2 }}>
                          <TextField.Root size="1" value={cell} style={{ width: 96 }} onChange={(e) => up({ sizeChart: { ...sc, rows: sc.rows.map((x, j) => (j === ri ? x.map((y, k) => (k === ci ? e.target.value : y)) : x)) } })} />
                        </td>
                      ))}
                      <td>
                        <IconButton size="1" variant="ghost" color="red" aria-label="ลบแถว" onClick={() => up({ sizeChart: { ...sc, rows: sc.rows.filter((_, j) => j !== ri) } })}>
                          <Trash2 size={12} />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TextField.Root mt="3" size="1" placeholder="หมายเหตุใต้ตาราง" value={sc.note ?? ""} onChange={(e) => up({ sizeChart: { ...sc, note: e.target.value } })} />
          </Card>

          {/* FAQ */}
          <Card size="2">
            <Flex justify="between" align="center" mb="3">
              <Heading as="h2" size="3">คำถามที่พบบ่อย</Heading>
              <Button size="1" variant="soft" onClick={() => up({ faq: [...s.faq, { q: "", a: "" }] })}><Plus size={12} /> เพิ่ม</Button>
            </Flex>
            <Flex direction="column" gap="3">
              {s.faq.map((f, i) => (
                <Flex key={i} direction="column" gap="1" p="2" style={{ background: "var(--gray-a2)", borderRadius: 8 }}>
                  <Flex gap="2">
                    <TextField.Root size="1" style={{ flex: 1 }} placeholder="คำถาม" value={f.q} onChange={(e) => up({ faq: s.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
                    <IconButton size="1" variant="ghost" color="red" aria-label="ลบคำถาม" onClick={() => up({ faq: s.faq.filter((_, j) => j !== i) })}><Trash2 size={12} /></IconButton>
                  </Flex>
                  <FormTextArea label="" size="1" rows={2} placeholder="คำตอบ" value={f.a} onChange={(e) => up({ faq: s.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
                </Flex>
              ))}
            </Flex>
          </Card>
        </Grid>
      </fieldset>

      {/* การเชื่อมต่อ */}
      <Grid columns={{ initial: "1", lg: "2" }} gap="4" mt="4" align="start">
        <Card size="2">
          <Heading as="h2" size="3" mb="3">การเชื่อมต่อ</Heading>
          <Flex direction="column" gap="3">
            <Flex justify="between" align="center" gap="2">
              <Text size="2">แจ้งเตือน LINE (ออเดอร์ใหม่ / สลิป / สต็อกใกล้หมด)</Text>
              {s.integrations.line ? (
                <Button size="1" variant="soft" onClick={() => run(() => api("/admin/settings/line-test", { body: {} }), "ส่งข้อความทดสอบไป LINE แล้ว")}>ทดสอบ</Button>
              ) : (
                <Badge color="gray">ยังไม่ตั้งค่า</Badge>
              )}
            </Flex>
            <Flex justify="between" align="center" gap="2">
              <Text size="2">พื้นที่เก็บรูป Cloudflare R2</Text>
              <Badge color={s.integrations.r2 ? "green" : "amber"}>{s.integrations.r2 ? "เชื่อมต่อแล้ว" : "ใช้ที่เก็บในเครื่อง (ชั่วคราว)"}</Badge>
            </Flex>
            <Text size="1" color="gray">ตั้งค่าใน .env.local บนเซิร์ฟเวอร์ (ดู .env.example)</Text>
          </Flex>
        </Card>

        <Card size="2">
          <Heading as="h2" size="3" mb="1">API เชื่อมสต็อกกับแพลตฟอร์มอื่น</Heading>
          <Text as="p" size="1" color="gray" mb="3">
            ใช้ให้ระบบอื่น (เช่น ตัวกลางเชื่อม Shopee/Lazada, Google Sheets) อ่าน/ตัดสต็อกผ่าน <Code size="1">/api/v1/stock</Code> ด้วย header <Code size="1">x-api-key</Code>
          </Text>
          {newKey && (
            <Callout.Root color="amber" mb="3">
              <Callout.Text>
                คัดลอกเก็บไว้ตอนนี้ — จะแสดงครั้งเดียว: <Code size="2" style={{ wordBreak: "break-all" }}>{newKey}</Code>
              </Callout.Text>
            </Callout.Root>
          )}
          <Flex gap="2" align="center" wrap="wrap">
            {s.apiKey ? <Code>{s.apiKey.preview}…</Code> : <Text size="2" color="gray">ยังไม่มีคีย์</Text>}
            {owner && (
              <>
                <Button
                  size="1"
                  variant="soft"
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ key: string }>("/admin/settings/api-key", { body: {} });
                      setNewKey(r.key);
                      const fresh = await mutate();
                      if (fresh) setS({ ...s!, apiKey: fresh.settings.apiKey });
                    }, "สร้างคีย์ใหม่แล้ว (คีย์เก่าใช้ไม่ได้อีก)")
                  }
                >
                  {s.apiKey ? "สร้างคีย์ใหม่" : "สร้างคีย์"}
                </Button>
                {s.apiKey && (
                  <Button
                    size="1"
                    variant="ghost"
                    color="red"
                    onClick={() =>
                      run(async () => {
                        await api("/admin/settings/api-key", { method: "DELETE" });
                        setNewKey(undefined);
                        setS({ ...s!, apiKey: undefined });
                      }, "ปิดการใช้ API แล้ว")
                    }
                  >
                    ปิดใช้งาน
                  </Button>
                )}
              </>
            )}
          </Flex>
        </Card>
      </Grid>
    </>
  );
}
