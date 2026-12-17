import NextLink from "next/link";
import Form from "next/form";
import { Box, Flex, Text, TextField } from "@radix-ui/themes";
import { Search } from "lucide-react";
import type { Category } from "@/lib/types";
import type { ProductQuery } from "@/lib/product-query";
import { SortSelect } from "./sort-select";
import styles from "./product.module.css";

function buildHref(query: ProductQuery) {
  const sp = new URLSearchParams();
  if (query.category) sp.set("category", query.category);
  if (query.q) sp.set("q", query.q);
  if (query.sort && query.sort !== "recommended") sp.set("sort", query.sort);
  const s = sp.toString();
  return s ? `/products?${s}` : "/products";
}

// Server component: category chips are plain links and search is a
// progressive-enhancement form, so filtering works without client JS.
export function ProductFilters({ query, total, categories }: { query: ProductQuery; total: number; categories: Category[] }) {
  const chips = [{ slug: undefined, name: "ทั้งหมด" }, ...categories];
  return (
    <Flex direction="column" gap="4">
      <Flex gap="2" wrap="wrap" asChild>
        <nav aria-label="หมวดหมู่สินค้า">
          {chips.map((c) => (
            <NextLink
              key={c.slug ?? "all"}
              href={buildHref({ ...query, category: c.slug })}
              scroll={false}
              className={styles.chip}
              data-active={query.category === c.slug}
              aria-current={query.category === c.slug ? "page" : undefined}
            >
              {c.name}
            </NextLink>
          ))}
        </nav>
      </Flex>

      <Flex gap="3" align="center" justify="between" wrap="wrap">
        <Box flexGrow="1" maxWidth="360px" asChild>
          <Form action="/products" scroll={false}>
            {query.category && <input type="hidden" name="category" value={query.category} />}
            {query.sort && query.sort !== "recommended" && <input type="hidden" name="sort" value={query.sort} />}
            <TextField.Root key={query.q} name="q" type="search" placeholder="ค้นหาสินค้า..." defaultValue={query.q} aria-label="ค้นหาสินค้า">
              <TextField.Slot>
                <Search size={16} />
              </TextField.Slot>
            </TextField.Root>
          </Form>
        </Box>
        <Flex align="center" gap="2">
          <Text size="2" color="gray">{total} รายการ</Text>
          <SortSelect value={query.sort ?? "recommended"} />
        </Flex>
      </Flex>
    </Flex>
  );
}
