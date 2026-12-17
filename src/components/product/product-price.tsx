import { Badge, Flex, Text } from "@radix-ui/themes";
import { formatPrice } from "@/lib/format";
import type { ProductSummary as Product } from "@/lib/types";
import styles from "./product.module.css";

type Props = Pick<Product, "price" | "compareAt"> & {
  size?: "sm" | "lg";
  showDiscount?: boolean;
};

export function ProductPrice({ price, compareAt, size = "sm", showDiscount = false }: Props) {
  const discount = compareAt ? Math.round((1 - price / compareAt) * 100) : 0;
  return (
    <Flex align="baseline" gap={size === "lg" ? "3" : "2"}>
      <Text size={size === "lg" ? "7" : "4"} weight="bold" className={styles.price}>
        {formatPrice(price)}
      </Text>
      {compareAt && (
        <Text size={size === "lg" ? "3" : "1"} color="gray" className={styles.priceOld}>
          <span className="sr-only">ราคาปกติ </span>
          {formatPrice(compareAt)}
        </Text>
      )}
      {showDiscount && discount > 0 && <Badge color="red">-{discount}%</Badge>}
    </Flex>
  );
}
