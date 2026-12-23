import type { Metadata } from "next";
import { CategoriesManager } from "@/components/admin/categories/categories-manager";

export const metadata: Metadata = { title: "หมวดหมู่" };

export default function CategoriesPage() {
  return <CategoriesManager />;
}
