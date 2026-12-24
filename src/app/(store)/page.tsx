import { Container, Section } from "@radix-ui/themes";
import { Reveal } from "@/components/motion/reveal";
import { Hero } from "@/components/home/hero";
import { LiveSection } from "@/components/home/live-section";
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
      <LiveSection />
      <Section size="1" pb="0">
        <Reveal><CategoryStrip /></Reveal>
      </Section>
      <Section size="1" pb="0">
        <Reveal><PromoBanner /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><BestSellers /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><ShopByCategory /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><AboutSection /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><SizeGuideSection /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><FaqSection /></Reveal>
      </Section>
      <Section size="2" pb="0">
        <Reveal><FeatureStrip /></Reveal>
      </Section>
    </Container>
  );
}
