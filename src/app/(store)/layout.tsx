import { Suspense } from "react";
import { CartProvider } from "@/providers/cart-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { MotionProvider } from "@/components/motion/motion-provider";
import { CookieNotice } from "@/components/layout/cookie-notice";
import { FloatingContact } from "@/components/layout/floating-contact";
import { StoreNotices } from "@/components/layout/store-notices";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <MotionProvider>
      <div className="site">
        <SiteHeader />
        <Suspense>
          <StoreNotices />
        </Suspense>
        <main className="site-main">{children}</main>
        <SiteFooter />
        <FloatingContact />
        <CookieNotice />
      </div>
      </MotionProvider>
    </CartProvider>
  );
}
