"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useState } from "react";
import { Badge, Box, Button, Card, Flex, Table, Text, TextField } from "@radix-ui/themes";
import { Plus, Search } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useAdmin } from "../use-admin";
import { AdminPageHeader } from "../page-header";

type Row = {
  slug: string;
  name: string;
  category: string;
  image: string;
  active: boolean;
  variantCount: number;
  stock: number;
  lowStockCount: number;
  minPrice: number;
};

export function ProductsList() {
  const { data } = useAdmin<{ products: Row[] }>("/products");
  const { data: cats } = useAdmin<{ categories: { slug: string; name: string }[] }>("/products/categories");
  const [q, setQ] = useState("");
  const catName = (s: string) => cats?.categories.find((c) => c.slug === s)?.name ?? s;
  const rows = data?.products.filter((p) => !q || `${p.name} ${p.slug}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <AdminPageHeader
        title="สินค้า"
        subtitle={data ? `${data.products.length} รายการ` : undefined}
        actions={
          <Button asChild>
            <NextLink href="/admin/products/new"><Plus size={16} /> เพิ่มสินค้า</NextLink>
          </Button>
        }
      />
      <Box maxWidth="320px" mb="3">
        <TextField.Root placeholder="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)}>
          <TextField.Slot><Search size={14} /></TextField.Slot>
        </TextField.Root>
      </Box>
      <Card>
        <Table.Root size="1">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>สินค้า</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>หมวด</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">ราคาเริ่ม</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">สต็อกรวม</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>สถานะ</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows?.map((p) => (
              <Table.Row key={p.slug} align="center">
                <Table.RowHeaderCell>
                  <NextLink href={`/admin/products/${p.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <Flex gap="3" align="center">
                      <Box position="relative" width="40px" height="40px" flexShrink="0" style={{ background: "var(--brand-50)", borderRadius: 6, overflow: "hidden" }}>
                        {p.image && <Image src={p.image} alt="" fill sizes="40px" style={{ objectFit: "contain" }} />}
                      </Box>
                      <Flex direction="column">
                        <Text size="2" weight="medium" className="brand-text">{p.name}</Text>
                        <Text size="1" color="gray">{p.variantCount} ตัวเลือก</Text>
                      </Flex>
                    </Flex>
                  </NextLink>
                </Table.RowHeaderCell>
                <Table.Cell>{catName(p.category)}</Table.Cell>
                <Table.Cell justify="end">{formatPrice(p.minPrice)}</Table.Cell>
                <Table.Cell justify="end">
                  {p.stock}
                  {p.lowStockCount > 0 && <Badge color="red" ml="2">ใกล้หมด {p.lowStockCount}</Badge>}
                </Table.Cell>
                <Table.Cell>
                  <Badge color={p.active ? "green" : "gray"}>{p.active ? "แสดง" : "ซ่อน"}</Badge>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
        {rows?.length === 0 && <Text as="p" size="2" color="gray" m="3">ไม่พบสินค้า</Text>}
      </Card>
    </>
  );
}
