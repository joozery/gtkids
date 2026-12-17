import { Container } from "@radix-ui/themes";
import { ProductDetailSkeleton } from "@/components/product/product-detail-skeleton";

export default function Loading() {
  return (
    <Container size="4" px="4" py="5">
      <ProductDetailSkeleton />
    </Container>
  );
}
