import type { Metadata } from "next";
import { Card, Container, Grid, Heading } from "@radix-ui/themes";
import { PageBanner } from "@/components/common/page-banner";
import { ContactChannels } from "@/components/contact/contact-channels";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata: Metadata = { title: "ติดต่อเรา" };

export default function ContactPage() {
  return (
    <>
      <PageBanner title="ติดต่อเรา" subtitle="สอบถามสินค้า ไซส์ หรือการสั่งซื้อได้ทุกช่องทาง" />
      <Container size="4" px="4" py="6">
        <Grid columns={{ initial: "1", md: "320px 1fr" }} gap="5" align="start">
          <ContactChannels />
          <Card size="3">
            <Heading as="h2" size="4" mb="4">ส่งข้อความถึงเรา</Heading>
            <ContactForm />
          </Card>
        </Grid>
      </Container>
    </>
  );
}
