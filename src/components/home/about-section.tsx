import Image from "next/image";
import NextLink from "next/link";
import { Box, Button, Flex, Grid, Heading, Text } from "@radix-ui/themes";
import { ArrowRight } from "lucide-react";
import { site } from "@/lib/site";
import styles from "./home.module.css";

export function AboutSection() {
  return (
    <Grid columns={{ initial: "1", md: "2" }} gap="6" align="center" className={styles.about}>
      <Box className={styles.aboutImage}>
        <Image src="/images/kids-rack.webp" alt="เสื้อผ้าเด็กสีพาสเทลบนราวไม้" fill unoptimized />
      </Box>
      <Flex direction="column" gap="3">
        <Text size="2" weight="medium" className="brand-text">เกี่ยวกับร้าน</Text>
        <Heading as="h2" size={{ initial: "6", md: "7" }}>
          {site.name} {site.slogan}
        </Heading>
        <Text size="3" color="gray">
          เราคัดสรรเสื้อผ้าเด็กที่ทั้งน่ารักและใส่สบาย เนื้อผ้าอ่อนโยนต่อผิว ระบายอากาศดี
          เหมาะกับการใช้ชีวิตประจำวันของน้องๆ ตั้งแต่ชุดใส่เล่นไปจนถึงชุดออกงาน
        </Text>
        <Flex gap="2" wrap="wrap" mt="2">
          <Button asChild size="3">
            <NextLink href="/products">
              เลือกซื้อสินค้า <ArrowRight size={16} />
            </NextLink>
          </Button>
          <Button asChild size="3" variant="outline">
            <NextLink href="/about">อ่านเพิ่มเติม</NextLink>
          </Button>
        </Flex>
      </Flex>
    </Grid>
  );
}
