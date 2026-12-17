"use client";

import { useState } from "react";
import { Button, Callout, Flex, Grid } from "@radix-ui/themes";
import { CheckCircle2 } from "lucide-react";
import { FormField, FormTextArea } from "@/components/ui/form-field";

export function ContactForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <Callout.Root color="green" role="status">
        <Callout.Icon><CheckCircle2 size={16} /></Callout.Icon>
        <Callout.Text>ได้รับข้อความแล้ว ทีมงานจะติดต่อกลับโดยเร็วที่สุด</Callout.Text>
      </Callout.Root>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // TODO: ส่งข้อมูลไปยัง backend
        setSent(true);
      }}
    >
      <Flex direction="column" gap="3">
        <Grid columns={{ initial: "1", sm: "2" }} gap="3">
          <FormField label="ชื่อ" name="name" required placeholder="ชื่อของคุณ" autoComplete="name" />
          <FormField label="เบอร์โทร" name="phone" type="tel" required placeholder="08x-xxx-xxxx" autoComplete="tel" />
        </Grid>
        <FormTextArea label="ข้อความ" name="message" required rows={5} placeholder="สอบถามเรื่อง..." />
        <Flex justify="end">
          <Button type="submit" size="2">ส่งข้อความ</Button>
        </Flex>
      </Flex>
    </form>
  );
}
