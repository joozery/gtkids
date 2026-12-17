import NextLink from "next/link";
import { Flex, Text } from "@radix-ui/themes";
import { ChevronRight } from "lucide-react";
import type { Category } from "@/lib/types";

export function ProductBreadcrumb({ category }: { category?: Category }) {
  const crumbs = [
    { href: "/", label: "หน้าแรก" },
    { href: "/products", label: "สินค้าทั้งหมด" },
    ...(category ? [{ href: `/products?category=${category.slug}`, label: category.name }] : []),
  ];
  return (
    <Flex asChild align="center" gap="1" mb="4" wrap="wrap">
      <nav aria-label="breadcrumb">
        {crumbs.map((c, i) => (
          <Flex key={c.href} align="center" gap="1">
            {i > 0 && <ChevronRight size={12} aria-hidden />}
            <Text size="1" color="gray" asChild>
              <NextLink href={c.href}>{c.label}</NextLink>
            </Text>
          </Flex>
        ))}
      </nav>
    </Flex>
  );
}
