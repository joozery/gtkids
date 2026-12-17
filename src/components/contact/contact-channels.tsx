import { Card, Flex, Text } from "@radix-ui/themes";
import { socials } from "@/lib/site";
import { SocialIcon } from "@/components/icons/social-icon";
import styles from "./contact.module.css";

export function ContactChannels() {
  return (
    <Flex direction="column" gap="3">
      {socials.map((s) => {
        const body = (
          <Flex align="center" gap="3">
            <SocialIcon id={s.id} tone="brand" size={28} />
            <Flex direction="column">
              <Text size="1" color="gray">{s.label}</Text>
              <Text size="2" weight="medium">{s.handle}</Text>
            </Flex>
          </Flex>
        );
        return (
          <Card key={s.id} asChild={Boolean(s.href)}>
            {s.href ? (
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.channelLink}>
                {body}
              </a>
            ) : (
              body
            )}
          </Card>
        );
      })}
    </Flex>
  );
}
