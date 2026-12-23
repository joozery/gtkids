import type { Metadata } from "next";
import { Container } from "@radix-ui/themes";
import { getStoreContent } from "@/server/queries/catalog";
import { SizeGuideView } from "@/components/info/size-guide-view";

export const metadata: Metadata = { title: "ตารางเทียบไซส์" };

export default async function SizeGuidePage() {
  const { sizeChart } = await getStoreContent();
  return (
    <Container size="3" px="4" py="6">
      <SizeGuideView chart={sizeChart} />
    </Container>
  );
}
