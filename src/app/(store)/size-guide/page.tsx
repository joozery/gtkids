import type { Metadata } from "next";
import NextLink from "next/link";
import { Button, Container, Flex, Text } from "@radix-ui/themes";
import { getStoreContent } from "@/server/queries/catalog";
import { PageBanner } from "@/components/common/page-banner";
import { SizeChartTable } from "@/components/info/size-chart-table";
import { SizeFinder } from "@/components/info/size-finder";

export const metadata: Metadata = { title: "ตารางเทียบไซส์" };

export default async function SizeGuidePage() {
  const { sizeChart } = await getStoreContent();
  return (
    <>
      <PageBanner title="ตารางเทียบไซส์" subtitle="เลือกไซส์ให้พอดีกับน้อง" />
      <Container size="3" px="4" py="6">
        <SizeFinder chart={sizeChart} />
        <Text as="p" size="3" weight="bold" mt="6" mb="3">ตารางไซส์ทั้งหมด</Text>
        <SizeChartTable chart={sizeChart} />
        <Flex direction="column" gap="2" mt="5">
          <Text size="2" weight="medium">วิธีวัดส่วนสูง</Text>
          <Text size="2" color="gray">
            ให้น้องยืนตัวตรงชิดผนัง เท้าชิดกัน แล้ววัดจากพื้นถึงศีรษะ จากนั้นเลือกไซส์ที่ครอบคลุมส่วนสูงของน้อง
          </Text>
        </Flex>
        <Button asChild mt="5">
          <NextLink href="/products">เลือกซื้อสินค้า</NextLink>
        </Button>
      </Container>
    </>
  );
}
