"use client";

import { useState } from "react";
import { Button, Callout, Flex, Grid } from "@radix-ui/themes";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import { api } from "@/lib/api";
import { FormField, FormTextArea } from "@/components/ui/form-field";

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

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
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(undefined);
        try {
          await api("/contact", { body: Object.fromEntries(f) });
          setSent(true);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Flex direction="column" gap="3">
        <Grid columns={{ initial: "1", sm: "2" }} gap="3">
          <FormField label="ชื่อ" name="name" required maxLength={80} placeholder="ชื่อของคุณ" autoComplete="name" />
          <FormField label="เบอร์โทร" name="phone" type="tel" required placeholder="08x-xxx-xxxx" autoComplete="tel" />
        </Grid>
        <FormTextArea label="ข้อความ" name="message" required rows={5} maxLength={1000} placeholder="สอบถามเรื่อง..." />
        {/* honeypot: ซ่อนจากคนจริง */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: "-9999px", opacity: 0 }} />
        {error && (
          <Callout.Root color="red" size="1" role="alert">
            <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}
        <Flex justify="end">
          <Button type="submit" size="3" loading={busy}><Send size={16} /> ส่งข้อความ</Button>
        </Flex>
      </Flex>
    </form>
  );
}
