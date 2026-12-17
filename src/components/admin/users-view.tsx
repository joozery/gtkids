"use client";

import { useState } from "react";
import { Badge, Button, Callout, Card, Flex, Grid, Heading, Select, Table, Text } from "@radix-ui/themes";
import { api } from "@/lib/api";
import { FormField } from "@/components/ui/form-field";
import { useAdmin, type AdminUser } from "./use-admin";
import { AdminPageHeader } from "./page-header";

export function UsersView() {
  const { data: me } = useAdmin<{ user: AdminUser }>("/me");
  const { data, mutate, error: loadError } = useAdmin<{ users: AdminUser[] }>("/users");
  const [form, setForm] = useState({ name: "", username: "", password: "", role: "staff" as AdminUser["role"] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (loadError) return <Text color="red">{loadError.message}</Text>;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api("/admin/users", { body: form });
      setForm({ name: "", username: "", password: "", role: "staff" });
      mutate();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(u: AdminUser) {
    if (!window.confirm(`ลบผู้ใช้ ${u.name}?`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method: "DELETE" });
      mutate();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <AdminPageHeader title="ผู้ใช้งานหลังบ้าน" subtitle="พนักงานจัดการออเดอร์/สินค้า/สต็อกได้ · เจ้าของเท่านั้นที่แก้ตั้งค่าร้านและผู้ใช้" />
      <Grid columns={{ initial: "1", md: "3fr 2fr" }} gap="4" align="start">
        <Card>
          <Table.Root size="1">
            <Table.Body>
              {data?.users.map((u) => (
                <Table.Row key={u.id} align="center">
                  <Table.Cell>
                    <Text size="2" weight="medium">{u.name}</Text>
                    <Text as="p" size="1" color="gray">{u.username}</Text>
                  </Table.Cell>
                  <Table.Cell><Badge color={u.role === "owner" ? "indigo" : "gray"}>{u.role === "owner" ? "เจ้าของ" : "พนักงาน"}</Badge></Table.Cell>
                  <Table.Cell justify="end">
                    {u.id !== me?.user.id && <Button size="1" variant="ghost" color="red" onClick={() => remove(u)}>ลบ</Button>}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Card>
        <Card size="2">
          <Heading as="h2" size="3" mb="3">เพิ่มผู้ใช้</Heading>
          <form onSubmit={add}>
            <Flex direction="column" gap="3">
              <FormField label="ชื่อที่แสดง" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <FormField label="ชื่อผู้ใช้" required autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              <FormField label="รหัสผ่าน (อย่างน้อย 8 ตัว)" required type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Select.Root value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AdminUser["role"] })}>
                <Select.Trigger />
                <Select.Content>
                  <Select.Item value="staff">พนักงาน</Select.Item>
                  <Select.Item value="owner">เจ้าของ</Select.Item>
                </Select.Content>
              </Select.Root>
              {error && <Callout.Root color="red" size="1"><Callout.Text>{error}</Callout.Text></Callout.Root>}
              <Button type="submit" loading={busy}>เพิ่มผู้ใช้</Button>
            </Flex>
          </form>
        </Card>
      </Grid>
    </>
  );
}
