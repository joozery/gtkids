import { Card, Flex, Text } from "@radix-ui/themes";
import { Headphones, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import { StaggerGrid, StaggerItem } from "@/components/motion/reveal";
import styles from "./common.module.css";

const features = (freeShippingMin: number) => [
  { icon: Truck, title: "จัดส่งฟรี", sub: `เมื่อสั่งครบ ${freeShippingMin}.-` },
  { icon: ShieldCheck, title: "สินค้าคุณภาพ", sub: "คัดสรรอย่างดี" },
  { icon: RefreshCw, title: "เปลี่ยนสินค้าได้", sub: "ภายใน 7 วัน" },
  { icon: Headphones, title: "บริการลูกค้า", sub: "พร้อมดูแล 24 ชม." },
];

export async function FeatureStrip() {
  const { freeShippingMin } = await getStoreContent();
  return (
    <Card variant="surface" className={styles.featureStrip}>
      <StaggerGrid columns={{ initial: "2", md: "4" }} gap="4" p={{ initial: "1", sm: "2" }}>
        {features(freeShippingMin).map(({ icon: Icon, title, sub }) => (
          <StaggerItem key={title}>
          <Flex align="center" gap="3">
            <Icon size={28} className="brand-icon" strokeWidth={1.75} aria-hidden />
            <Flex direction="column">
              <Text size="2" weight="medium">{title}</Text>
              <Text size="1" color="gray">{sub}</Text>
            </Flex>
          </Flex>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </Card>
  );
}
