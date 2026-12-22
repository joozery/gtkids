import { Container, Section } from "@radix-ui/themes";
import { Hero } from "@/components/home/hero";
import { CategoryStrip } from "@/components/home/category-strip";
import { PromoBanner } from "@/components/home/promo-banner";
import { BestSellers } from "@/components/home/best-sellers";
import { ShopByCategory } from "@/components/home/shop-by-category";
import { AboutSection } from "@/components/home/about-section";
import { SizeGuideSection } from "@/components/home/size-guide-section";
import { FaqSection } from "@/components/home/faq-section";
import { FeatureStrip } from "@/components/common/feature-strip";

export default function HomePage() {
  return (
    <Container size="4" px="4">
      <Hero />
      <Section size="1" pb="0">
        <CategoryStrip />
      </Section>
      <Section size="1" pb="0">
        <PromoBanner />
      </Section>
      <Section size="2" pb="0">
        <BestSellers />
      </Section>
      <Section size="2" pb="0">
        <ShopByCategory />
      </Section>
      <Section size="2" pb="0">
        <AboutSection />
      </Section>
      <Section size="2" pb="0">
        <SizeGuideSection />
      </Section>
      <Section size="2" pb="0">
        <FaqSection />
      </Section>
      <Section size="2" pb="0">
        <FeatureStrip />
      </Section>
    </Container>
  );
}
