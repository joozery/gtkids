import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { Theme } from "@radix-ui/themes";
// Radix Themes: โหลดเฉพาะชุดสีที่ใช้ แทน styles.css ทั้งก้อน
import "@radix-ui/themes/tokens/base.css";
import "@radix-ui/themes/tokens/colors/indigo.css";
import "@radix-ui/themes/tokens/colors/slate.css";
import "@radix-ui/themes/tokens/colors/gray.css";
import "@radix-ui/themes/tokens/colors/red.css";
import "@radix-ui/themes/tokens/colors/green.css";
import "@radix-ui/themes/tokens/colors/amber.css";
import "@radix-ui/themes/tokens/colors/blue.css";
import "@radix-ui/themes/components.css";
import "@radix-ui/themes/utilities.css";
import "./globals.css";
import { site } from "@/lib/site";

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-sans-thai",
  subsets: ["thai", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${site.name} — เสื้อผ้าเด็ก น่ารัก ใส่สบาย`, template: `%s | ${site.name}` },
  description: site.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={notoSansThai.variable}>
      <body>
        <Theme accentColor="indigo" grayColor="slate" radius="medium" scaling="95%">
          {children}
        </Theme>
      </body>
    </html>
  );
}
