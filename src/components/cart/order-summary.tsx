import { Box, Card, Flex, Heading, Progress, Separator, Skeleton, Text } from "@radix-ui/themes";
import { formatPrice } from "@/lib/format";
import type { CartQuote } from "./use-cart-quote";

/** สรุปยอด: รวม / ค่าส่ง / สุทธิ (ตัวเลขจาก server) */
export function OrderSummary({ quote, codFee = 0, children }: { quote?: CartQuote; codFee?: number; children?: React.ReactNode }) {
  const remaining = quote ? Math.max(0, quote.freeShippingMin - quote.subtotal) : 0;
  return (
    <Card size="2">
      <Flex direction="column" gap="3">
        <Heading as="h2" size="4">สรุปคำสั่งซื้อ</Heading>
        <Row label="ยอดรวมสินค้า" value={quote && formatPrice(quote.subtotal)} />
        <Row label="ค่าจัดส่ง" value={quote && (quote.shippingFee === 0 ? "ฟรี" : formatPrice(quote.shippingFee))} />
        {codFee > 0 && <Row label="ค่าธรรมเนียมเก็บเงินปลายทาง" value={formatPrice(codFee)} />}
        {quote && quote.freeShippingMin > 0 && (
          <Box>
            <Progress value={Math.min(100, (quote.subtotal / quote.freeShippingMin) * 100)} size="1" />
            <Text size="1" color="gray" as="p" mt="1">
              {remaining === 0
                ? "ยินดีด้วย! คุณได้รับสิทธิ์จัดส่งฟรี"
                : `ช้อปเพิ่มอีก ${formatPrice(remaining)} เพื่อรับสิทธิ์จัดส่งฟรี`}
            </Text>
          </Box>
        )}
        <Separator size="4" />
        <Flex justify="between" align="baseline">
          <Text size="3" weight="medium">{codFee > 0 ? "ยอดเก็บปลายทาง" : "ยอดสุทธิ"}</Text>
          <Skeleton loading={!quote}>
            <Text size="5" weight="bold" className="brand-text">{formatPrice((quote?.total ?? 0) + codFee)}</Text>
          </Skeleton>
        </Flex>
        {children}
      </Flex>
    </Card>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <Flex justify="between">
      <Text size="2" color="gray">{label}</Text>
      <Skeleton loading={value === undefined}>
        <Text size="2">{value ?? "฿0"}</Text>
      </Skeleton>
    </Flex>
  );
}
