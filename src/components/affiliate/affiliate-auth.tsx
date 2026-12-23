"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OAuthButtons, useProviders } from "@/components/auth/oauth-buttons";
import authStyles from "@/components/auth/auth.module.css";
import Image from "next/image";
import { Button, Callout, Flex, Text, TextField } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import styles from "./portal.module.css";

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className={styles.authWrap}>
      <div className={styles.authCard}>
        <Image src="/images/logo.png" alt="GT Kids" width={150} height={70} style={{ height: "auto", marginBottom: 12 }} priority />
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

const Err = ({ message }: { message: string }) => (
  <Callout.Root color="red" size="1">
    <Callout.Icon><AlertCircle size={16} /></Callout.Icon>
    <Callout.Text>{message}</Callout.Text>
  </Callout.Root>
);

export function AffiliateLogin() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const urlError = useSearchParams().get("error");
  const [error, setError] = useState<string | undefined>(urlError ?? undefined);
  const providers = useProviders();
  const social = Boolean(providers && (providers.line || providers.google));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      await api("/affiliate/login", { body: { username, password } });
      router.replace("/affiliate");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <Card title="เข้าสู่ระบบนายหน้า" subtitle="ดูยอดขาย ค่าคอม และสร้างลิงก์ไปแชร์ตอนไลฟ์">
      {social && (
        <>
          <OAuthButtons intent="affiliate-login" />
          <div className={authStyles.divider}>หรือใช้ชื่อผู้ใช้</div>
        </>
      )}
      <form onSubmit={submit}>
        <Flex direction="column" gap="3">
          <label>
            <Text as="div" size="2" mb="1" weight="medium">ชื่อผู้ใช้</Text>
            <TextField.Root size="3" required autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label>
            <Text as="div" size="2" mb="1" weight="medium">รหัสผ่าน</Text>
            <TextField.Root size="3" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <Err message={error} />}
          <Button size="3" type="submit" loading={loading}>เข้าสู่ระบบ</Button>
          <Text size="1" color="gray">ลืมรหัสผ่าน? ติดต่อร้านเพื่อขอลิงก์ตั้งรหัสผ่านใหม่</Text>
        </Flex>
      </form>
    </Card>
  );
}

export function AffiliateJoin({ token }: { token: string }) {
  const router = useRouter();
  const [name, setName] = useState<string>();
  const [invalid, setInvalid] = useState<string>();
  const [form, setForm] = useState({ username: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const urlError = useSearchParams().get("error");
  const [error, setError] = useState<string | undefined>(urlError ?? undefined);
  const providers = useProviders();
  const social = Boolean(providers && (providers.line || providers.google));

  useEffect(() => {
    api<{ name: string }>(`/affiliate/invite/${encodeURIComponent(token)}`)
      .then((r) => setName(r.name))
      .catch((e: Error) => setInvalid(e.message));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirm) return setError("รหัสผ่านสองช่องไม่ตรงกัน");
    setLoading(true);
    setError(undefined);
    try {
      await api("/affiliate/accept", { body: { token, username: form.username, password: form.password } });
      router.replace("/affiliate");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  if (invalid) return <Card title="ลิงก์ใช้ไม่ได้"><Err message={invalid} /></Card>;
  if (!name) return <Card title="กำลังตรวจลิงก์…"><span /></Card>;

  return (
    <Card title={`ยินดีต้อนรับ ${name}`} subtitle="สมัครด้วย LINE / Google หรือตั้งชื่อผู้ใช้และรหัสผ่านเพื่อเริ่มเป็นนายหน้า GT Kids">
      {social && (
        <>
          <OAuthButtons intent="affiliate-join" token={token} verb="สมัคร" />
          <div className={authStyles.divider}>หรือตั้งรหัสผ่านเอง</div>
        </>
      )}
      <form onSubmit={submit}>
        <Flex direction="column" gap="3">
          <label>
            <Text as="div" size="2" mb="1" weight="medium">ชื่อผู้ใช้</Text>
            <TextField.Root size="3" required autoFocus minLength={3} maxLength={40} autoComplete="username" placeholder="a-z 0-9 . _ -" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </label>
          <label>
            <Text as="div" size="2" mb="1" weight="medium">รหัสผ่าน (อย่างน้อย 8 ตัว)</Text>
            <TextField.Root size="3" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label>
            <Text as="div" size="2" mb="1" weight="medium">ยืนยันรหัสผ่าน</Text>
            <TextField.Root size="3" type="password" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </label>
          {error && <Err message={error} />}
          <Button size="3" type="submit" loading={loading}>สร้างบัญชี</Button>
        </Flex>
      </form>
    </Card>
  );
}
