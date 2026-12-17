import type { ComponentProps } from "react";
import { Grid } from "@radix-ui/themes";
import type { ProductSummary as Product } from "@/lib/types";
import { ProductCard } from "./product-card";

type Props = {
  products: Product[];
  columns?: ComponentProps<typeof Grid>["columns"];
};

export function ProductGrid({ products, columns = { initial: "2", sm: "3", md: "4", lg: "5" } }: Props) {
  return (
    <Grid columns={columns} gap="3">
      {products.map((p) => (
        <ProductCard key={p.slug} product={p} />
      ))}
    </Grid>
  );
}
