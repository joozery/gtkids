import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatInbox } from "@/components/admin/chats/chat-inbox";

export const metadata: Metadata = { title: "แชทลูกค้า" };

export default function ChatsPage() {
  return (
    <Suspense>
      <ChatInbox />
    </Suspense>
  );
}
