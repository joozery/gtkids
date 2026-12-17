import type { Metadata } from "next";
import { Suspense } from "react";
import { StockList } from "@/components/admin/stock/stock-list";

export const metadata: Metadata = { title: "สต็อก" };

export default function StockPage() {
  return (
    <Suspense>
      <StockList />
    </Suspense>
  );
}
