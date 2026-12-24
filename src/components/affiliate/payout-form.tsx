"use client";

import { useState } from "react";
import { Button, Flex, Select, Text, TextField } from "@radix-ui/themes";
import { Check } from "lucide-react";
import { api } from "@/lib/api";
import { BankLogo } from "@/components/common/bank-logo";
import { BANKS, findBank } from "@/lib/banks";
import type { Me } from "./use-affiliate";
import styles from "./portal.module.css";

export function PayoutForm({ initial, onSaved }: { initial: Me["affiliate"]["payout"]; onSaved: () => void }) {
  const [f, setF] = useState(initial ?? { method: "promptpay" as const, bankName: "", accountName: "", accountNo: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(undefined);
    try {
      if (f.method === "bank" && !f.bankName) throw new Error("กรุณาเลือกธนาคาร");
      await api("/affiliate/me/payout", { method: "PATCH", body: { ...f, bankName: f.method === "bank" ? f.bankName : "" } });
      setMsg({ ok: true, text: "บันทึกแล้ว" });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={save}>
      <h2>บัญชีรับค่าคอม</h2>
      <p>ร้านจะโอนค่าคอมเข้าบัญชีนี้</p>
      {initial && (
        <div className={styles.acct}>
          {initial.method === "bank" ? <BankLogo name={initial.bankName} size={40} /> : <span className={styles.ppMark}>PromptPay</span>}
          <div>
            <b>{initial.method === "bank" ? initial.bankName : "พร้อมเพย์"}</b>
            <span>{initial.accountName} · {initial.accountNo}</span>
          </div>
        </div>
      )}
      <Flex direction="column" gap="3">
        <Select.Root value={f.method} onValueChange={(method) => setF({ ...f, method: method as "promptpay" | "bank" })}>
          <Select.Trigger />
          <Select.Content position="popper">
            <Select.Item value="promptpay">พร้อมเพย์ (เบอร์โทร/เลขบัตร)</Select.Item>
            <Select.Item value="bank">บัญชีธนาคาร</Select.Item>
          </Select.Content>
        </Select.Root>
        {f.method === "bank" && (
          <Select.Root value={f.bankName ? findBank(f.bankName)?.name ?? f.bankName : ""} onValueChange={(bankName) => setF({ ...f, bankName })} required>
            <Select.Trigger placeholder="เลือกธนาคาร" />
            <Select.Content position="popper">
              {f.bankName && !findBank(f.bankName) && <Select.Item value={f.bankName}>{f.bankName}</Select.Item>}
              {BANKS.map((b) => (
                <Select.Item key={b.key} value={b.name}>
                  <Flex align="center" gap="2"><BankLogo name={b.name} size={22} />{b.name}</Flex>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        )}
        <TextField.Root required placeholder="ชื่อบัญชี" maxLength={100} value={f.accountName} onChange={(e) => setF({ ...f, accountName: e.target.value })} />
        <TextField.Root required inputMode="numeric" placeholder={f.method === "promptpay" ? "เบอร์พร้อมเพย์" : "เลขบัญชี"} maxLength={30} value={f.accountNo} onChange={(e) => setF({ ...f, accountNo: e.target.value })} />
        <Flex align="center" gap="3">
          <Button type="submit" loading={busy}>บันทึก</Button>
          {msg && <Text size="2" color={msg.ok ? "green" : "red"}>{msg.ok && <Check size={14} style={{ verticalAlign: "-2px" }} />} {msg.text}</Text>}
        </Flex>
      </Flex>
    </form>
  );
}

