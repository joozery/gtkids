"use client";

import { useEffect } from "react";
import NextLink from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Callout, Card, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { OAuthButtons, useProviders } from "./oauth-buttons";

const safe = (n: string | null) => (n && /^\/(?![/\\])/.test(n) ? n : "/account");

export function LoginPanel() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safe(params.get("next"));
  const error = params.get("error");
  const providers = useProviders();
  const me = useSWR<{ customer: { id: string } | null }>("/me", swrFetcher);

  useEffect(() => {
    if (me.data?.customer) router.replace(next);
  }, [me.data, next, router]);

  const none = providers && !providers.line && !providers.google;
  return (
    <Container size="1" px="4" py="8">
      <Card size="4">
        <Flex direction="column" gap="4">
          <div>
            <Heading as="h1" size="6" mb="1">เข้าสู่ระบบ</Heading>
            <Text size="2" color="gray">เข้าสู่ระบบเพื่อกรอกที่อยู่อัตโนมัติและดูประวัติคำสั่งซื้อจากทุกเครื่อง</Text>
          </div>
          {error && (
            <Callout.Root color="red" size="1">
              <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
              <Callout.Text>{error}</Callout.Text>
            </Callout.Root>
          )}
          <OAuthButtons intent="customer" next={next} />
          {none && <Text size="2" color="gray">ขณะนี้ยังไม่เปิดให้เข้าสู่ระบบ — สั่งซื้อโดยไม่ต้องเข้าสู่ระบบได้เลย</Text>}
          <Text size="2" color="gray">
            ไม่ต้องเข้าสู่ระบบก็สั่งซื้อได้ · <NextLink href="/products">เลือกซื้อสินค้า</NextLink>
          </Text>
          <Text size="1" color="gray">
            เมื่อเข้าสู่ระบบ ถือว่ายอมรับ <NextLink href="/terms">ข้อกำหนดการใช้งาน</NextLink> และ <NextLink href="/privacy">นโยบายความเป็นส่วนตัว</NextLink>
          </Text>
        </Flex>
      </Card>
    </Container>
  );
}
