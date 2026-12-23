import { Suspense } from "react";
import { CartProvider } from "@/providers/cart-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { MotionProvider } from "@/components/motion/motion-provider";
import { CookieNotice } from "@/components/layout/cookie-notice";
import { FloatingContact } from "@/components/layout/floating-contact";
import { getSocials } from "@/server/queries/catalog";
import { RefCapture } from "@/components/layout/ref-capture";
import { StoreNotices } from "@/components/layout/store-notices";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const socials = await getSocials();
  return (
    <CartProvider>
      <MotionProvider>
      <div className="site">
        <SiteHeader />
        <Suspense>
          <StoreNotices />
          <RefCapture />
        </Suspense>
        <main className="site-main">{children}</main>
        <SiteFooter />
        <FloatingContact socials={socials} />
        <CookieNotice />
      </div>
      </MotionProvider>
    </CartProvider>
  );
}
