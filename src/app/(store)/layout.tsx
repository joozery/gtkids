import { Suspense } from "react";
import { CartProvider } from "@/providers/cart-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FloatingContact } from "@/components/layout/floating-contact";
import { StoreNotices } from "@/components/layout/store-notices";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <div className="site">
        <SiteHeader />
        <Suspense>
          <StoreNotices />
        </Suspense>
        <main className="site-main">{children}</main>
        <SiteFooter />
        <FloatingContact />
      </div>
    </CartProvider>
  );
}
