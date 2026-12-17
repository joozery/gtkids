import NextLink from "next/link";
import { Button, Card, Flex, Text } from "@radix-ui/themes";
import { ShoppingBag } from "lucide-react";

export function CartEmpty() {
  return (
    <Card size="3">
      <Flex direction="column" align="center" gap="3" py="6">
        <ShoppingBag size={40} className="brand-icon" strokeWidth={1.5} aria-hidden />
        <Text size="3">ยังไม่มีสินค้าในตะกร้า</Text>
        <Button asChild>
          <NextLink href="/products">เลือกซื้อสินค้า</NextLink>
        </Button>
      </Flex>
    </Card>
  );
}
