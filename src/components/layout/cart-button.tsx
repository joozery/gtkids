"use client";

import NextLink from "next/link";
import { Badge, IconButton } from "@radix-ui/themes";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/providers/cart-provider";
import styles from "./header.module.css";

export function CartButton() {
  const { count } = useCart();
  return (
    <IconButton asChild variant="ghost" color="gray" highContrast aria-label={`ตะกร้าสินค้า ${count} ชิ้น`}>
      <NextLink href="/cart" className={styles.cartLink}>
        <ShoppingCart size={20} />
        {count > 0 && (
          <Badge color="red" variant="solid" radius="full" size="1" className={styles.cartCount}>
            {count}
          </Badge>
        )}
      </NextLink>
    </IconButton>
  );
}
