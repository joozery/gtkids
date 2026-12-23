import { Box, Container, Flex, Text } from "@radix-ui/themes";
import { ShieldCheck, Truck } from "lucide-react";
import { getStoreContent } from "@/server/queries/catalog";
import { SocialLinks } from "@/components/common/social-links";
import styles from "./header.module.css";

export async function TopBar() {
  const { freeShippingMin, storefront } = await getStoreContent();
  const { announcement } = storefront;
  return (
    <Box className={styles.topBar}>
      <Container size="4" px="4">
        <Flex align="center" justify={{ initial: "center", md: "between" }} height="34px" gap="4">
          <Flex align="center" gap="4">
            <Flex align="center" gap="2">
              <Truck size={15} aria-hidden />
              <Text size="1">จัดส่งฟรี เมื่อครบ {freeShippingMin}.-</Text>
            </Flex>
            {announcement.enabled && announcement.text && (
              <>
                <span className={styles.topBarSep} aria-hidden />
                <Flex align="center" gap="2">
                  <ShieldCheck size={15} aria-hidden />
                  {announcement.href ? (
                    <Text size="1" asChild><a href={announcement.href} className={styles.topBarLink}>{announcement.text}</a></Text>
                  ) : (
                    <Text size="1">{announcement.text}</Text>
                  )}
                </Flex>
              </>
            )}
          </Flex>
          <Box display={{ initial: "none", md: "block" }}>
            <Text size="1" asChild>
              <div>
                <SocialLinks tone="mono" size={14} />
              </div>
            </Text>
          </Box>
        </Flex>
      </Container>
    </Box>
  );
}
