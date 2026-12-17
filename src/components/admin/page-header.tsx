import { Flex, Heading, Text } from "@radix-ui/themes";

export function AdminPageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <Flex justify="between" align={{ initial: "start", sm: "center" }} gap="3" mb="4" direction={{ initial: "column", sm: "row" }}>
      <Flex direction="column" gap="1">
        <Heading as="h1" size="6">{title}</Heading>
        {subtitle && <Text size="2" color="gray">{subtitle}</Text>}
      </Flex>
      {actions && <Flex gap="2" wrap="wrap">{actions}</Flex>}
    </Flex>
  );
}
