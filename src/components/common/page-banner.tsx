import { Box, Container, Heading, Text } from "@radix-ui/themes";
import styles from "./common.module.css";

export function PageBanner({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <Box className={styles.pageBanner}>
      <Container size="4" px="4" py="5">
        <Heading as="h1" size={{ initial: "6", md: "7" }} className="brand-text">
          {title}
        </Heading>
        {subtitle && (
          <Text as="p" size="2" color="gray" mt="1">
            {subtitle}
          </Text>
        )}
      </Container>
    </Box>
  );
}
