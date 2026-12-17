import type { Metadata } from "next";
import Image from "next/image";
import { Container, Flex, Grid, Heading, Section, Text } from "@radix-ui/themes";
import { site } from "@/lib/site";
import { PageBanner } from "@/components/common/page-banner";
import { FeatureStrip } from "@/components/common/feature-strip";

export const metadata: Metadata = { title: "เกี่ยวกับเรา" };

export default function AboutPage() {
  return (
    <>
      <PageBanner title="เกี่ยวกับเรา" subtitle={site.tagline} />
      <Container size="4" px="4">
        <Section size="2">
          <Grid columns={{ initial: "1", md: "2" }} gap="6" align="center">
            <Flex direction="column" gap="3">
              <Heading as="h2" size="6" className="brand-text">
                {site.name} {site.slogan}
              </Heading>
              <Text size="3" color="gray">
                เราตั้งใจคัดสรรเสื้อผ้าเด็กที่ทั้งน่ารักและใส่สบาย เลือกเนื้อผ้าที่อ่อนโยนต่อผิว
                ระบายอากาศดี เหมาะกับการใช้ชีวิตประจำวันของน้องๆ
              </Text>
              <Text size="3" color="gray">
                เพราะเราเชื่อว่าทุกวันควรเป็นวันที่ดีของน้อง ตั้งแต่ชุดใส่เล่นสบายๆ ไปจนถึงชุดออกงานสุดพิเศษ
              </Text>
            </Flex>
            <Image
              src="/images/hero-kids.png"
              alt="เด็กๆ ในชุด GT Kids"
              width={560}
              height={400}
              sizes="(max-width: 1024px) 100vw, 560px"
              className="h-auto w-full rounded-lg"
            />
          </Grid>
        </Section>
        <FeatureStrip />
      </Container>
    </>
  );
}
