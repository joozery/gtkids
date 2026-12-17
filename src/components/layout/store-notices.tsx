"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Callout, Container, Flex, Text } from "@radix-ui/themes";
import { Clock, Store } from "lucide-react";
import { api } from "@/lib/api";
import { getMyOrders, orderUrl, type MyOrder } from "@/lib/my-orders";
import { useStoreSettings } from "@/providers/store-status";
import { useCart } from "@/providers/cart-provider";
import { Countdown } from "@/components/common/countdown";
import type { CustomerOrder } from "@/server/services/orders";

/**
 * แถบแจ้งเตือนด้านบนของทุกหน้า:
 *  - ร้านปิด
 *  - มีคำสั่งซื้อรอชำระเงิน (ลูกค้าปัดแอปทิ้งแล้วกลับมาใหม่ก็ยังเห็น)
 *  - มีตะกร้า/ฟอร์มสั่งซื้อค้างไว้
 */
export function StoreNotices() {
  const pathname = usePathname();
  const { settings } = useStoreSettings();
  const pending = usePendingOrder(pathname);
  const resume = useCheckoutResume(pathname);

  const closed = settings && !settings.storeOpen;
  if (!closed && !pending && !resume) return null;

  return (
    <Container size="4" px="4" pt="3">
      <Flex direction="column" gap="2">
        {closed && (
          <Callout.Root color="red" variant="surface" size="1">
            <Callout.Icon><Store size={16} /></Callout.Icon>
            <Callout.Text>
              <b>ร้านปิดชั่วคราว</b> — {settings.closedMessage}
            </Callout.Text>
          </Callout.Root>
        )}
        {pending && (
          <Callout.Root color="amber" variant="surface" size="1">
            <Callout.Icon><Clock size={16} /></Callout.Icon>
            <Flex align="center" justify="between" gap="3" wrap="wrap" width="100%">
              <Text size="2">
                คำสั่งซื้อ <b>{pending.order.orderNo}</b> รอชำระเงิน
                {pending.order.expiresAt && (
                  <> — เหลือเวลา <Countdown to={pending.order.expiresAt} /></>
                )}
              </Text>
              <Button size="1" asChild>
                <NextLink href={orderUrl(pending.ref)}>ชำระเงิน / แนบสลิป</NextLink>
              </Button>
            </Flex>
          </Callout.Root>
        )}
        {resume && !pending && (
          <Callout.Root color="indigo" variant="surface" size="1">
            <Flex align="center" justify="between" gap="3" wrap="wrap" width="100%">
              <Text size="2">คุณมีสินค้าในตะกร้าและกรอกข้อมูลสั่งซื้อค้างไว้</Text>
              <Button size="1" asChild>
                <NextLink href="/checkout">สั่งซื้อต่อ</NextLink>
              </Button>
            </Flex>
          </Callout.Root>
        )}
      </Flex>
    </Container>
  );
}

function usePendingOrder(pathname: string) {
  const [pending, setPending] = useState<{ ref: MyOrder; order: CustomerOrder } | null>(null);
  useEffect(() => {
    if (pathname.startsWith("/orders/")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hide on the order page itself
      setPending(null);
      return;
    }
    let cancelled = false;
    const recent = getMyOrders().filter((o) => Date.now() - Date.parse(o.createdAt) < 7 * 86_400_000).slice(0, 3);
    (async () => {
      for (const ref of recent) {
        try {
          const { order } = await api<{ order: CustomerOrder }>(`/orders/${ref.orderNo}?t=${encodeURIComponent(ref.token)}`);
          if (order.status === "pending_payment") {
            if (!cancelled) setPending({ ref, order });
            return;
          }
        } catch {
          // ignore
        }
      }
      if (!cancelled) setPending(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);
  return pending;
}

function useCheckoutResume(pathname: string) {
  const { count, hydrated } = useCart();
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read draft flag from storage
    setHasDraft(Boolean(localStorage.getItem("gtkids-checkout-draft")));
  }, [pathname]);
  return hydrated && count > 0 && hasDraft && !["/checkout", "/cart"].includes(pathname);
}
