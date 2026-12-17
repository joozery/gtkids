import type { ComponentProps } from "react";
import { Card, Grid, Skeleton } from "@radix-ui/themes";
import styles from "./product.module.css";

export function ProductGridSkeleton({
  count = 5,
  columns = { initial: "2", sm: "3", md: "4", lg: "5" },
}: {
  count?: number;
  columns?: ComponentProps<typeof Grid>["columns"];
}) {
  return (
    <Grid columns={columns} gap="3" aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <Skeleton className={styles.cardMedia} />
          <Skeleton height="14px" mt="3" />
          <Skeleton height="20px" width="50%" mt="2" />
        </Card>
      ))}
    </Grid>
  );
}
