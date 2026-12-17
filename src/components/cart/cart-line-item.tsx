import Image from "next/image";
import NextLink from "next/link";
import { Flex, IconButton, Text } from "@radix-ui/themes";
import { Minus, Plus, Trash2 } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCartActions, type CartItem } from "@/providers/cart-provider";
import styles from "./cart.module.css";

export function CartLineItem({ item, maxQty, issue }: { item: CartItem; maxQty?: number; issue?: string }) {
  const { setQty, remove } = useCartActions();
  const { sku, qty } = item;

  return (
    <Flex gap="3" align="center">
      <NextLink href={`/products/${item.slug}`} className={styles.thumb}>
        {item.image && <Image src={item.image} alt={item.name} fill sizes="72px" />}
      </NextLink>
      <Flex direction="column" gap="1" flexGrow="1" minWidth="0">
        <Text size="2" weight="medium" truncate>{item.name}</Text>
        <Text size="1" color="gray">
          {item.color}
          {item.pattern ? ` · ${item.pattern}` : ""} · ไซส์ {item.size}
        </Text>
        <Flex align="center" gap="2">
          <IconButton size="1" variant="soft" aria-label="ลดจำนวน" onClick={() => setQty(sku, qty - 1)}>
            <Minus size={12} />
          </IconButton>
          <Text size="2" className={styles.qty}>{qty}</Text>
          <IconButton
            size="1"
            variant="soft"
            aria-label="เพิ่มจำนวน"
            onClick={() => setQty(sku, qty + 1)}
            disabled={maxQty !== undefined && qty >= maxQty}
          >
            <Plus size={12} />
          </IconButton>
        </Flex>
        {issue && <Text size="1" color="red">{issue}</Text>}
      </Flex>
      <Flex direction="column" align="end" gap="2">
        <Text size="2" weight="bold" className="brand-text">{formatPrice(item.price * qty)}</Text>
        <IconButton size="1" variant="ghost" color="red" aria-label={`ลบ ${item.name}`} onClick={() => remove(sku)}>
          <Trash2 size={14} />
        </IconButton>
      </Flex>
    </Flex>
  );
}
