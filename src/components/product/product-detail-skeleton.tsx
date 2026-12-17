import { Flex, Grid, Skeleton } from "@radix-ui/themes";
import styles from "./product.module.css";

export function ProductDetailSkeleton() {
  return (
    <>
      <Skeleton width="200px" height="14px" mb="4" />
      <Grid columns={{ initial: "1", md: "2" }} gap={{ initial: "5", md: "7" }} aria-busy>
        <Skeleton className={styles.gallery} />
        <Flex direction="column" gap="3">
          <Skeleton width="70%" height="32px" />
          <Skeleton width="30%" height="28px" />
          <Skeleton width="60%" height="32px" mt="4" />
          <Skeleton width="40%" height="40px" />
        </Flex>
      </Grid>
    </>
  );
}
