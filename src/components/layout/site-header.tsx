import NextLink from "next/link";
import { Box, Container, Flex, IconButton } from "@radix-ui/themes";
import { PackageSearch } from "lucide-react";
import { getCategories, getSocials } from "@/server/queries/catalog";
import { TopBar } from "./top-bar";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";
import { SearchDialog } from "./search-dialog";
import { CartButton } from "./cart-button";
import { AccountButton } from "./account-button";
import { LiveNavLink } from "./live-nav-link";
import styles from "./header.module.css";

// Server component: หมวดหมู่มาจาก cache — มีแค่เมนู/ค้นหา/ตะกร้าที่เป็น client
export async function SiteHeader() {
  const [cats, socials] = await Promise.all([getCategories(), getSocials()]);
  const categories = cats.map(({ slug, name, image }) => ({ slug, name, image }));
  return (
    <header className={styles.header}>
      <TopBar />
      <Container size="4" px="4">
        <Flex align="center" justify="between" height={{ initial: "60px", md: "72px" }} gap="4">
          <Flex align="center" gap="2">
            <Box display={{ initial: "block", lg: "none" }}>
              <MobileMenu categories={categories} socials={socials} />
            </Box>
            <Logo />
          </Flex>

          <Box display={{ initial: "none", lg: "block" }}>
            <MainNav categories={categories} />
          </Box>

          <Flex align="center" gap="4">
            <LiveNavLink />
            <SearchDialog />
            <IconButton asChild variant="ghost" color="gray" highContrast aria-label="ติดตามพัสดุ">
              <NextLink href="/track">
                <PackageSearch size={20} />
              </NextLink>
            </IconButton>
            <AccountButton />
            <CartButton />
          </Flex>
        </Flex>
      </Container>
    </header>
  );
}
