"use client";

import NextLink from "next/link";
import { DropdownMenu, IconButton } from "@radix-ui/themes";
import { Menu } from "lucide-react";
import type { Category } from "@/lib/types";
import { helpLinks, mainLinks } from "@/lib/site";

export function MobileMenu({ categories }: { categories: Pick<Category, "slug" | "name">[] }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        <IconButton variant="ghost" color="gray" highContrast aria-label="เมนู">
          <Menu size={22} />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        {mainLinks.map((l) => (
          <DropdownMenu.Item key={l.href} asChild>
            <NextLink href={l.href}>{l.label}</NextLink>
          </DropdownMenu.Item>
        ))}
        {categories.length > 0 && (
          <>
            <DropdownMenu.Separator />
            <DropdownMenu.Label>หมวดหมู่</DropdownMenu.Label>
            {categories.map((c) => (
              <DropdownMenu.Item key={c.slug} asChild>
                <NextLink href={`/products?category=${c.slug}`}>{c.name}</NextLink>
              </DropdownMenu.Item>
            ))}
          </>
        )}
        <DropdownMenu.Separator />
        {helpLinks.map((l) => (
          <DropdownMenu.Item key={l.href} asChild>
            <NextLink href={l.href}>{l.label}</NextLink>
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
