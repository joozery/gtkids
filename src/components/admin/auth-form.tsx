"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import NextLink from "next/link";
import Image from "next/image";
import { Button, Callout, Checkbox, Flex, IconButton, Text, TextField } from "@radix-ui/themes";
import { AlertCircle, ArrowLeft, BarChart3, Eye, EyeOff, Info, Lock, Package, ScanLine, User, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import styles from "./auth.module.css";

const noopSubscribe = () => () => {};

// Read the year on the client only so the prerendered shell stays static.
function CurrentYear() {
  return useSyncExternalStore(noopSubscribe, () => new Date().getFullYear(), () => null);
}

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
    <AuthCard title="ยินดีต้อนรับกลับมา 👋" subtitle="เข้าสู่ระบบเพื่อจัดการออเดอร์ สินค้า และสต็อกของร้าน">
      {needsSetup && (
        <Callout.Root color="blue" size="2" mb="4">
          <Callout.Icon><Info size={16} /></Callout.Icon>
          <Callout.Text>
            ยังไม่มีผู้ใช้ในระบบ — <NextLink href="/admin/setup">ตั้งค่าร้านครั้งแรก</NextLink>
          </Callout.Text>
        </Callout.Root>
      )}
      <form onSubmit={submit}>
        <Flex direction="column" gap="4">
          <IconField label="ชื่อผู้ใช้" icon={User} placeholder="กรอกชื่อผู้ใช้" required autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <PasswordField label="รหัสผ่าน" placeholder="กรอกรหัสผ่าน" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <ErrorNote message={error} />}
          <Button size="3" type="submit" loading={loading} className={styles.submit}>เข้าสู่ระบบ</Button>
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
        <Flex direction="column" gap="4">
          <IconField label="ชื่อที่แสดง" icon={User} placeholder="เช่น คุณเจ้าของร้าน" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <IconField label="ชื่อผู้ใช้ (ใช้ล็อกอิน)" icon={User} required autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <PasswordField label="รหัสผ่าน (อย่างน้อย 8 ตัว)" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Text as="label" size="2">
            <Flex gap="2" align="center">
              <Checkbox checked={form.sampleData} onCheckedChange={(v) => setForm({ ...form, sampleData: v === true })} />
              ใส่สินค้าตัวอย่าง 5 รายการ (ลบ/แก้ทีหลังได้)
            </Flex>
          </Text>
          {error && <ErrorNote message={error} />}
          <Button size="3" type="submit" loading={loading} className={styles.submit}>สร้างบัญชีและเริ่มใช้งาน</Button>
        </Flex>
      </form>
    </AuthCard>
  );
}

type FieldProps = { label: string } & React.ComponentProps<typeof TextField.Root>;

function IconField({ label, icon: Icon, ...props }: FieldProps & { icon: LucideIcon }) {
  return (
    <label>
      <Text as="div" size="2" mb="1" weight="medium">{label}</Text>
      <TextField.Root size="3" {...props}>
        <TextField.Slot><Icon size={16} /></TextField.Slot>
      </TextField.Root>
    </label>
  );
}

function PasswordField({ label, ...props }: FieldProps) {
  const [show, setShow] = useState(false);
  return (
    <label>
      <Text as="div" size="2" mb="1" weight="medium">{label}</Text>
      <TextField.Root size="3" {...props} type={show ? "text" : "password"}>
        <TextField.Slot><Lock size={16} /></TextField.Slot>
        <TextField.Slot>
          <IconButton
            type="button"
            size="1"
            variant="ghost"
            color="gray"
            aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            onClick={() => setShow((v) => !v)}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </IconButton>
        </TextField.Slot>
      </TextField.Root>
    </label>
  );
}

const highlights: { icon: LucideIcon; label: string }[] = [
  { icon: Package, label: "จัดการออเดอร์" },
  { icon: ScanLine, label: "สแกนสต็อก" },
  { icon: BarChart3, label: "ดูยอดขาย" },
];

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <aside className={styles.visual}>
        <Image src="/images/kids-rack.webp" alt="" fill priority sizes="55vw" className={styles.visualImg} />
        <div className={styles.visualBrand}>
          <span className={styles.mark}>GT</span>
          <span>GT Kids<small>ระบบหลังบ้าน</small></span>
        </div>
        <div className={styles.visualCopy}>
          <h2>ดูแลร้านเสื้อผ้าเด็ก<br />ได้ครบในที่เดียว</h2>
          <p>ติดตามออเดอร์ ปรับสต็อก และดูยอดขายของ GT Kids ได้ทุกที่ ทุกเวลา</p>
          <div className={styles.chips}>
            {highlights.map(({ icon: Icon, label }) => (
              <span key={label} className={styles.chip}><Icon size={14} />{label}</span>
            ))}
          </div>
        </div>
      </aside>

      <main className={styles.formSide}>
        <div className={styles.formWrap}>
          <Image src="/images/logo.png" alt="GT Kids" width={210} height={98} className={styles.logo} priority />
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </div>
        <footer className={styles.footer}>
          <NextLink href="/"><Flex as="span" align="center" gap="1"><ArrowLeft size={14} />กลับไปหน้าร้าน</Flex></NextLink>
          <span>© <CurrentYear /> GT Kids</span>
        </footer>
      </main>
    </div>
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
