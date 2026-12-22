import type { Metadata } from "next";
import { UsersView } from "@/components/admin/users/users-view";

export const metadata: Metadata = { title: "ผู้ใช้งาน" };

export default function UsersPage() {
  return <UsersView />;
}
