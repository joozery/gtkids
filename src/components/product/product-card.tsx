import Image from "next/image";
import NextLink from "next/link";
import { Badge, Box, Card, Flex, IconButton, Text } from "@radix-ui/themes";
import { ShoppingCart } from "lucide-react";
import type { ProductSummary } from "@/lib/types";
import { ProductPrice } from "./product-price";
import styles from "./product.module.css";

// Server component — ไม่มี JS ฝั่ง client (เลือกสี/ไซส์ในหน้าสินค้า)
export function ProductCard({ product }: { product: ProductSummary }) {
  const href = `/products/${product.slug}`;
  return (
    <Card className={styles.card}>
      <NextLink href={href} className={styles.cardMedia}>
        {product.image && (
          <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px" />
        )}
        {product.badge && (
          <Badge variant="solid" size="1" className={styles.badge} color={product.badge === "ใหม่" ? "red" : undefined}>
            {product.badge}
          </Badge>
        )}
      </NextLink>
      <Box pt="3">
        <NextLink href={href} className={styles.name}>
          <Text size="2" truncate as="p">{product.name}</Text>
        </NextLink>
        <Text size="1" color="gray" truncate as="p">
          {product.colors.length > 1 ? `${product.colors.length} สี · ` : ""}ไซส์ {product.sizes[0]}
          {product.sizes.length > 1 ? `–${product.sizes.at(-1)}` : ""}
        </Text>
        <Flex align="center" justify="between" mt="1" gap="2">
          <ProductPrice price={product.price} compareAt={product.compareAt} />
          <IconButton size="1" radius="full" asChild>
            <NextLink href={href} aria-label={`เลือก ${product.name}`}>
              <ShoppingCart size={14} />
            </NextLink>
          </IconButton>
        </Flex>
      </Box>
    </Card>
  );
}
