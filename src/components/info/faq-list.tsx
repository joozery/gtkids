import { Accordion } from "radix-ui";
import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/types";
import styles from "./info.module.css";

export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <Accordion.Root type="single" collapsible className={styles.faq}>
      {items.map((f, i) => (
        <Accordion.Item key={i} value={String(i)} className={styles.faqItem}>
          <Accordion.Header asChild>
            <h3>
              <Accordion.Trigger className={styles.faqTrigger}>
                <span className={styles.faqNum}>{i + 1}</span>
                <span className={styles.faqQ}>{f.q}</span>
                <ChevronDown size={16} aria-hidden className={styles.faqChevron} />
              </Accordion.Trigger>
            </h3>
          </Accordion.Header>
          <Accordion.Content className={styles.faqContent}>
            <p>{f.a}</p>
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
