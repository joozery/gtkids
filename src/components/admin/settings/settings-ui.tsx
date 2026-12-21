"use client";

import { useState } from "react";
import { Button, Callout, IconButton, Spinner, Tooltip } from "@radix-ui/themes";
import { AlertCircle, CheckCircle2, Copy, Lock, type LucideIcon } from "lucide-react";
import type { SectionForm as Form } from "./use-settings-section";
import type { SettingsSection } from "./types";
import styles from "./settings.module.css";

export function SectionHead({ title, description }: { title: string; description?: string }) {
  return (
    <header className={styles.sectionHead}>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </header>
  );
}

export function SettingsCard({
  icon: Icon,
  iconNode,
  title,
  description,
  action,
  children,
}: {
  icon?: LucideIcon;
  iconNode?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        {(Icon || iconNode) && <span className={styles.cardIcon}>{iconNode ?? (Icon && <Icon size={18} />)}</span>}
        <div className={styles.cardTitle}>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {action && <div className={styles.cardAction}>{action}</div>}
      </div>
      {children && <div className={styles.cardBody}>{children}</div>}
    </section>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className={styles.hint}>{children}</p>;
}

/**
 * โครงของหน้าหมวด: โหลด / error / อ่านอย่างเดียว (พนักงาน) / แถบบันทึก
 */
export function SectionPage<S extends SettingsSection>({
  form,
  title,
  description,
  children,
}: {
  form: Form<S>;
  title: string;
  description?: string;
  children: (value: NonNullable<Form<S>["value"]>) => React.ReactNode;
}) {
  if (!form.value) {
    return (
      <>
        <SectionHead title={title} description={description} />
        {form.error ? <LoadError message={form.error.message} retry={form.retry} retrying={form.retrying} /> : <Loading />}
      </>
    );
  }
  return (
    <>
      <SectionHead title={title} description={description} />
      {!form.owner && <ReadOnlyNote />}
      <fieldset disabled={!form.owner} className={styles.fieldset}>
        <div className={styles.stack}>{children(form.value)}</div>
      </fieldset>
      <SaveBar form={form} />
    </>
  );
}

function SaveBar<S extends SettingsSection>({ form }: { form: Form<S> }) {
  if (form.dirty) {
    return (
      <div className={styles.saveBar} role="status">
        <span className={styles.saveText}>{form.result && !form.result.ok ? `บันทึกไม่สำเร็จ: ${form.result.text}` : "มีการแก้ไขที่ยังไม่บันทึก"}</span>
        <Button variant="ghost" color="gray" highContrast style={{ color: "#fff" }} onClick={form.reset} disabled={form.saving}>ยกเลิก</Button>
        <Button color="gray" highContrast onClick={form.save} loading={form.saving} style={{ background: "#fff", color: "var(--brand-900)" }}>บันทึก</Button>
      </div>
    );
  }
  if (form.result?.ok) {
    return (
      <div className={styles.saveBar} data-tone="ok" role="status">
        <CheckCircle2 size={18} />
        <span className={styles.saveText}>{form.result.text} — หน้าร้านอัปเดตทันที</span>
      </div>
    );
  }
  return null;
}

export function ReadOnlyNote() {
  return (
    <Callout.Root color="gray" mb="4" size="1">
      <Callout.Icon><Lock size={14} /></Callout.Icon>
      <Callout.Text>ดูได้อย่างเดียว — เฉพาะเจ้าของร้านที่แก้ไขการตั้งค่าได้</Callout.Text>
    </Callout.Root>
  );
}

export function Loading() {
  return (
    <div className={styles.empty}>
      <Spinner size="3" style={{ margin: "0 auto 8px" }} />
      กำลังโหลด…
    </div>
  );
}

export function LoadError({ message, retry, retrying }: { message: string; retry: () => void; retrying?: boolean }) {
  return (
    <Callout.Root color="red">
      <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
      <Callout.Text>
        โหลดการตั้งค่าไม่ได้: {message}{" "}
        <Button size="1" variant="soft" color="red" loading={retrying} onClick={retry}>ลองใหม่</Button>
      </Callout.Text>
    </Callout.Root>
  );
}

export function Note({ note }: { note?: { ok: boolean; text: string } }) {
  if (!note) return null;
  return (
    <Callout.Root color={note.ok ? "green" : "red"} size="1">
      <Callout.Icon>{note.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}</Callout.Icon>
      <Callout.Text>{note.text}</Callout.Text>
    </Callout.Root>
  );
}

export function CopyBox({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.copyBox}>
      <code>{text}</code>
      <Tooltip content={copied ? "คัดลอกแล้ว" : "คัดลอก"}>
        <IconButton
          size="1"
          variant="ghost"
          color={copied ? "green" : "gray"}
          aria-label="คัดลอก"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
        </IconButton>
      </Tooltip>
    </div>
  );
}

/** ช่องตัวเลข — ว่าง = 0 */
export const toInt = (v: string) => Math.max(0, Math.round(Number(v)) || 0);

