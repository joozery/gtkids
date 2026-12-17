"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import NextLink from "next/link";
import { Box, Button, Callout, Card, Checkbox, Flex, Heading, Text } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import { FormField } from "@/components/ui/form-field";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    api<{ needsSetup: boolean }>("/admin/setup-status").then((r) => setNeedsSetup(r.needsSetup)).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      await api("/admin/login", { body: { username, password } });
      router.replace(next?.startsWith("/admin") ? next : "/admin");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthCard title="เข้าสู่ระบบหลังบ้าน">
      {needsSetup && (
        <Callout.Root color="blue" size="1" mb="3">
          <Callout.Text>
            ยังไม่มีผู้ใช้ในระบบ — <NextLink href="/admin/setup">ตั้งค่าร้านครั้งแรก</NextLink>
          </Callout.Text>
        </Callout.Root>
      )}
      <form onSubmit={submit}>
        <Flex direction="column" gap="3">
          <FormField label="ชื่อผู้ใช้" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <FormField label="รหัสผ่าน" required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <ErrorNote message={error} />}
          <Button size="3" type="submit" loading={loading}>เข้าสู่ระบบ</Button>
        </Flex>
      </form>
    </AuthCard>
  );
}

export function SetupForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", username: "", password: "", sampleData: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      await api("/admin/setup", { body: form });
      router.replace("/admin");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthCard title="ตั้งค่าร้านครั้งแรก" subtitle="สร้างบัญชีเจ้าของร้าน (ทำได้ครั้งเดียว)">
      <form onSubmit={submit}>
        <Flex direction="column" gap="3">
          <FormField label="ชื่อที่แสดง" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <FormField label="ชื่อผู้ใช้ (ใช้ล็อกอิน)" required autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <FormField label="รหัสผ่าน (อย่างน้อย 8 ตัว)" required minLength={8} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Text as="label" size="2">
            <Flex gap="2" align="center">
              <Checkbox checked={form.sampleData} onCheckedChange={(v) => setForm({ ...form, sampleData: v === true })} />
              ใส่สินค้าตัวอย่าง 5 รายการ (ลบ/แก้ทีหลังได้)
            </Flex>
          </Text>
          {error && <ErrorNote message={error} />}
          <Button size="3" type="submit" loading={loading}>สร้างบัญชีและเริ่มใช้งาน</Button>
        </Flex>
      </form>
    </AuthCard>
  );
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Flex align="center" justify="center" minHeight="100dvh" p="4" style={{ background: "var(--gray-2)" }}>
      <Box width="100%" maxWidth="400px">
        <Card size="4">
          <Text size="5" weight="bold" className="brand-text">GT Kids</Text>
          <Heading as="h1" size="5" mt="2">{title}</Heading>
          {subtitle && <Text size="2" color="gray">{subtitle}</Text>}
          <Box mt="4">{children}</Box>
        </Card>
      </Box>
    </Flex>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <Callout.Root color="red" size="1">
      <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
      <Callout.Text>{message}</Callout.Text>
    </Callout.Root>
  );
}
