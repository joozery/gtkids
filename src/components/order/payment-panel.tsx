"use client";

import { useRef, useState } from "react";
import { Box, Button, Callout, Card, Code, Flex, Heading, Text } from "@radix-ui/themes";
import { AlertCircle, CheckCircle2, Clock, Copy, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { uploadImage } from "@/lib/upload";
import type { CustomerOrder } from "@/server/services/orders";
import { BankLogo } from "@/components/common/bank-logo";
import { Countdown } from "@/components/common/countdown";
import styles from "./order.module.css";

export type PaymentInfo =
  | { method: "promptpay"; name: string; qrSvg: string }
  | { method: "bank"; bankName: string; accountName: string; accountNo: string };

export function PaymentPanel({
  order,
  payment,
  token,
  onChange,
}: {
  order: CustomerOrder;
  payment: PaymentInfo;
  token: string;
  onChange: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const reviewing = order.status === "payment_review";

  async function onFile(file?: File) {
    if (!file) return;
    setUploading(true);
    setError(undefined);
    try {
      const { key } = await uploadImage<{ uploadUrl: string; key: string }>(
        file,
        `/orders/${order.orderNo}/slip/upload-url`,
        { t: token },
        1400,
      );
      await api(`/orders/${order.orderNo}/slip`, { body: { t: token, key } });
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Card size="3">
      <Flex direction="column" gap="4">
        <Flex justify="between" align="center" gap="3" wrap="wrap">
          <Heading as="h2" size="4">ชำระเงิน {formatPrice(order.total)}</Heading>
          {order.expiresAt && !reviewing && (
            <Flex align="center" gap="1">
              <Clock size={14} />
              <Text size="2" color="red">
                ชำระภายใน <Countdown to={order.expiresAt} onDone={onChange} />
              </Text>
            </Flex>
          )}
        </Flex>

        {reviewing ? (
          <Callout.Root color="blue">
            <Callout.Icon><CheckCircle2 size={16} /></Callout.Icon>
            <Callout.Text>ได้รับสลิปแล้ว ร้านกำลังตรวจสอบการชำระเงิน — ระบบจะอัปเดตสถานะให้อัตโนมัติ</Callout.Text>
          </Callout.Root>
        ) : payment.method === "promptpay" ? (
          <Flex direction={{ initial: "column", sm: "row" }} gap="4" align={{ initial: "center", sm: "start" }}>
            <Box className={styles.qr} dangerouslySetInnerHTML={{ __html: payment.qrSvg }} aria-label="QR พร้อมเพย์" />
            <Flex direction="column" gap="2">
              <Text size="2">สแกน QR ด้วยแอปธนาคาร ยอดเงินจะถูกใส่ให้อัตโนมัติ</Text>
              {payment.name && <Text size="2" color="gray">ชื่อบัญชี: {payment.name}</Text>}
              <Text size="2" color="gray">ชำระแล้วกรุณาแนบสลิปด้านล่าง</Text>
            </Flex>
          </Flex>
        ) : (
          <Flex direction="column" gap="2">
            <Text size="2">โอนเงินเข้าบัญชี</Text>
            <Flex align="center" gap="3">
              <BankLogo name={payment.bankName} size={48} />
              <Flex direction="column">
                <Text size="3" weight="medium">{payment.bankName}</Text>
                <Text size="2" color="gray">ชื่อบัญชี: {payment.accountName}</Text>
              </Flex>
            </Flex>
            <Flex align="center" gap="2">
              <Code size="4">{payment.accountNo}</Code>
              <Button
                size="1"
                variant="soft"
                onClick={() => {
                  navigator.clipboard.writeText(payment.accountNo.replace(/\D/g, ""));
                  setCopied(true);
                }}
              >
                <Copy size={12} /> {copied ? "คัดลอกแล้ว" : "คัดลอก"}
              </Button>
            </Flex>
          </Flex>
        )}

        {error && (
          <Callout.Root color="red" size="1">
            <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <Button size="3" variant={reviewing ? "soft" : "solid"} loading={uploading} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> {reviewing ? "แนบสลิปใหม่" : "แนบสลิปการโอนเงิน"}
        </Button>
      </Flex>
    </Card>
  );
}
