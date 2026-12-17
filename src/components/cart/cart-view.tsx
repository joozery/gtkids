"use client";

import NextLink from "next/link";
import { Button, Card, Flex, Grid, Separator } from "@radix-ui/themes";
import { useCart } from "@/providers/cart-provider";
import { useStoreSettings } from "@/providers/store-status";
import { CartEmpty } from "./cart-empty";
import { CartLineItem } from "./cart-line-item";
import { OrderSummary } from "./order-summary";
import { useCartQuote } from "./use-cart-quote";

export function CartView() {
  const { items, hydrated } = useCart();
  const { quote, issues } = useCartQuote();
  const { settings } = useStoreSettings();

  if (!hydrated) return null;
  if (items.length === 0) return <CartEmpty />;

  const closed = settings && !settings.storeOpen;
  const blocked = issues.length > 0 || !quote || closed;

  return (
    <Grid columns={{ initial: "1", md: "1fr 340px" }} gap="5" align="start">
      <Card>
        <Flex direction="column">
          {items.map((item, i) => (
            <div key={item.sku}>
              {i > 0 && <Separator size="4" my="3" />}
              <CartLineItem
                item={item}
                maxQty={quote?.lines.find((l) => l.sku === item.sku)?.stock}
                issue={issues.find((x) => x.sku === item.sku)?.message}
              />
            </div>
          ))}
        </Flex>
      </Card>
      <OrderSummary quote={quote}>
        <Button size="3" asChild={!blocked} disabled={blocked}>
          {blocked ? <span>{closed ? "ร้านปิดชั่วคราว" : "กรุณาแก้ไขรายการในตะกร้า"}</span> : <NextLink href="/checkout">สั่งซื้อสินค้า</NextLink>}
        </Button>
        <Button size="2" variant="ghost" asChild>
          <NextLink href="/products">เลือกซื้อสินค้าต่อ</NextLink>
        </Button>
      </OrderSummary>
    </Grid>
  );
}
