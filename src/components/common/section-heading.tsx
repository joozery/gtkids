import NextLink from "next/link";
import { Button, Flex, Heading, Text } from "@radix-ui/themes";
import { ArrowRight } from "lucide-react";

type Props = {
  title: string;
  subtitle?: string;
  href?: string;
};

export function SectionHeading({ title, subtitle, href }: Props) {
  return (
    <Flex align="end" justify="between" gap="3" mb="4">
      <Flex direction="column" gap="1">
        <Heading as="h2" size={{ initial: "5", md: "6" }} className="brand-text">
          {title}
        </Heading>
        {subtitle && <Text size="2" color="gray">{subtitle}</Text>}
      </Flex>
      {href && (
        <Button asChild variant="outline" size="1" radius="full">
          <NextLink href={href}>
            ดูทั้งหมด <ArrowRight size={14} />
          </NextLink>
        </Button>
      )}
    </Flex>
  );
}
