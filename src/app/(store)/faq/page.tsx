import type { Metadata } from "next";
import NextLink from "next/link";
import { Container, Text } from "@radix-ui/themes";
import { getStoreContent } from "@/server/queries/catalog";
import { PageBanner } from "@/components/common/page-banner";
import { FaqList } from "@/components/info/faq-list";

export const metadata: Metadata = { title: "คำถามที่พบบ่อย" };

export default async function FaqPage() {
  const { faq } = await getStoreContent();
  return (
    <>
      <PageBanner title="คำถามที่พบบ่อย" />
      <Container size="4" px="4" py="6">
        <FaqList items={faq} />
        <Text as="p" size="2" color="gray" mt="4">
          ไม่พบคำตอบที่ต้องการ? <NextLink href="/contact">ติดต่อเรา</NextLink>
        </Text>
      </Container>
    </>
  );
}
