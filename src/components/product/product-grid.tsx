import type { ComponentProps } from "react";
import type { Grid } from "@radix-ui/themes";
import type { ProductSummary as Product } from "@/lib/types";
import { StaggerGrid, StaggerItem } from "@/components/motion/reveal";
import { ProductCard } from "./product-card";

type Props = {
  products: Product[];
  columns?: ComponentProps<typeof Grid>["columns"];
};

export function ProductGrid({ products, columns = { initial: "2", sm: "3", md: "4", lg: "5" } }: Props) {
  return (
    <StaggerGrid columns={columns} gap="3">
      {products.map((p) => (
        // ห่อด้วย div ของ motion เพื่อไม่ให้ transform ของแอนิเมชันไปทับ hover ของการ์ด
        <StaggerItem key={p.slug}>
          <ProductCard product={p} />
        </StaggerItem>
      ))}
    </StaggerGrid>
  );
}
