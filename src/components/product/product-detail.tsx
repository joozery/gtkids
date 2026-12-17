import { Badge, Box, Flex, Grid, Heading, Separator, Text } from "@radix-ui/themes";
import NextLink from "next/link";
import type { ProductDetail as Product } from "@/lib/types";
import { ProductPrice } from "./product-price";
import { ProductPurchase } from "./product-purchase";
import { ProductGallery } from "./product-gallery";

export function ProductDetail({ product }: { product: Product }) {
  return (
    <Grid columns={{ initial: "1", md: "2" }} gap={{ initial: "5", md: "7" }}>
      <ProductGallery images={product.images} alt={product.name} />

      <Flex direction="column" gap="4">
        <Flex direction="column" gap="2">
          {product.badge && <Box><Badge>{product.badge}</Badge></Box>}
          <Heading as="h1" size={{ initial: "6", md: "7" }}>{product.name}</Heading>
          <ProductPrice price={product.price} compareAt={product.compareAt} size="lg" showDiscount />
        </Flex>
        <Separator size="4" />
        <ProductPurchase product={product} />
        <Separator size="4" />
        <Flex direction="column" gap="2">
          <Heading as="h2" size="3">รายละเอียดสินค้า</Heading>
          <Text size="2" color="gray" style={{ whiteSpace: "pre-line" }}>{product.description}</Text>
          <Text size="2" color="gray">
            ไม่แน่ใจไซส์? ดู <NextLink href="/size-guide">ตารางเทียบไซส์</NextLink>
          </Text>
        </Flex>
      </Flex>
    </Grid>
  );
}
