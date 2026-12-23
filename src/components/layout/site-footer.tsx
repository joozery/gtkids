import NextLink from "next/link";
import Form from "next/form";
import { Container, Flex, Grid, Text } from "@radix-ui/themes";
import { Banknote, Crown, Landmark, QrCode, Search, Star } from "lucide-react";
import { getCategories, getSocials, getStoreContent } from "@/server/queries/catalog";
import { helpLinks, site } from "@/lib/site";
import { SocialIcon } from "@/components/icons/social-icon";
import styles from "./footer.module.css";

const supportLinks = [
  { href: "/size-guide", label: "ตารางเทียบไซส์" },
  { href: "/track", label: "ติดตามพัสดุ" },
  ...helpLinks,
];

export async function SiteFooter() {
  const [categories, socials, { payment }] = await Promise.all([getCategories(), getSocials(), getStoreContent()]);
  return (
    <footer className={styles.footer}>
      {/* ขอบคลื่นด้านบน ตามแบบ mockup */}
      <svg className={styles.wave} viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden>
        <path d="M0 48V22C180 2 360 2 540 16S900 42 1080 26 1320 4 1440 14V48Z" />
      </svg>

      <div className={styles.body}>
        <Star className={`${styles.star} ${styles.s1}`} aria-hidden />
        <Star className={`${styles.star} ${styles.s2}`} aria-hidden />
        <Star className={`${styles.star} ${styles.s3}`} aria-hidden />

        <Container size="4" px="4">
          {/* แบรนด์กลางหน้า */}
          <div className={styles.brandRow}>
            <span className={styles.rule} aria-hidden />
            <NextLink href="/" className={styles.brand} aria-label={`${site.name} หน้าแรก`}>
              <Crown className={styles.crown} aria-hidden />
              <span className={styles.brandName}>{site.name}</span>
              <span className={styles.tagline}>{site.tagline}</span>
            </NextLink>
            <span className={styles.rule} aria-hidden />
          </div>

          <Grid columns={{ initial: "2", md: "1.2fr 1.3fr 0.9fr 1.3fr" }} gapX="6" gapY="5"  className={styles.grid}>
            <Flex direction="column" gap="3" gridColumn={{ initial: "1 / -1", md: "auto" }}>
              <Text size="2" className={styles.muted}>{site.description}</Text>
              <ul className={styles.socials}>
                {socials.map((s) => {
                  const icon = <SocialIcon id={s.id} tone="mono" size={18} />;
                  return (
                    <li key={s.id}>
                      {s.href ? (
                        <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.socialBtn} aria-label={`${s.label} ${s.handle}`} title={`${s.label} ${s.handle}`}>
                          {icon}
                        </a>
                      ) : (
                        <span className={styles.socialBtn} title={`${s.label} ${s.handle}`}>
                          {icon}
                          <span className="sr-only">{s.label} {s.handle}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Flex>

            <FooterColumn title="เลือกซื้อ">
              <div className={styles.twoCol}>
                <NextLink href="/products" className={styles.link}>สินค้าทั้งหมด</NextLink>
                {categories.map((c) => (
                  <NextLink key={c.slug} href={`/products?category=${c.slug}`} className={styles.link}>
                    {c.name}
                  </NextLink>
                ))}
              </div>
            </FooterColumn>

            <FooterColumn title="ช่วยเหลือ">
              {supportLinks.map((l) => (
                <NextLink key={l.href} href={l.href} className={styles.link}>
                  {l.label}
                </NextLink>
              ))}
            </FooterColumn>

            <FooterColumn title="ติดตามคำสั่งซื้อ" wide>
              <Form action="/track" className={styles.trackForm}>
                <label htmlFor="footer-order" className="sr-only">เลขคำสั่งซื้อ</label>
                <input id="footer-order" name="no" placeholder="เลขคำสั่งซื้อ เช่น GT261218001" className={styles.trackInput} autoComplete="off" />
                <button type="submit" className={styles.trackBtn} aria-label="ค้นหาคำสั่งซื้อ">
                  <Search size={16} />
                </button>
              </Form>
              <Text size="1" className={styles.muted} mt="1">ช่องทางชำระเงิน</Text>
              <Flex gap="2" wrap="wrap">
                {payment.promptpay.enabled && <span className={styles.chip}><QrCode size={14} aria-hidden /> พร้อมเพย์</span>}
                {payment.bank.enabled && <span className={styles.chip}><Landmark size={14} aria-hidden /> โอนผ่านธนาคาร</span>}
                {payment.cod.enabled && <span className={styles.chip}><Banknote size={14} aria-hidden /> เก็บเงินปลายทาง</span>}
              </Flex>
            </FooterColumn>
          </Grid>
        </Container>

        <div className={styles.bottom}>
          <Container size="4" px="4">
            <Flex justify="between" align="center" gap="2" wrap="wrap">
              <Text size="1" className={styles.muted}>© {site.name} · {site.slogan}</Text>
              <Flex gap="4" wrap="wrap">
                <NextLink href="/privacy" className={styles.smallLink}>นโยบายความเป็นส่วนตัว</NextLink>
                <NextLink href="/terms" className={styles.smallLink}>ข้อกำหนดการใช้บริการ</NextLink>
                <NextLink href="/about" className={styles.smallLink}>เกี่ยวกับเรา</NextLink>
                <NextLink href="/contact" className={styles.smallLink}>ติดต่อเรา</NextLink>
              </Flex>
            </Flex>
          </Container>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, wide, children }: { title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <Flex direction="column" gap="2" gridColumn={wide ? { initial: "1 / -1", md: "auto" } : undefined}>
      <h3 className={styles.heading}>{title}</h3>
      {children}
    </Flex>
  );
}
