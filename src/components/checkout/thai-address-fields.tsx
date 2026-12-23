"use client";

import useSWR from "swr";
import { Grid, Select, Text } from "@radix-ui/themes";
import styles from "./checkout.module.css";

/** [จังหวัด, [[อำเภอ/เขต, [[ตำบล/แขวง, รหัสไปรษณีย์], …]], …]] — public/data/th-address.json (kongvut/thai-province-data, MIT) */
type AddressData = [string, [string, [string, string][]][]][];

export type AddressValue = { province: string; district: string; subdistrict: string; postcode: string };

const fetchData = (url: string) => fetch(url).then((r) => (r.ok ? (r.json() as Promise<AddressData>) : Promise.reject(new Error("load"))));

/** จังหวัด → อำเภอ → ตำบล เลือกจากรายการ พร้อมเติมรหัสไปรษณีย์ให้อัตโนมัติ */
export function ThaiAddressFields({ value, onChange }: { value: AddressValue; onChange: (patch: AddressValue) => void }) {
  const { data, error } = useSWR("/data/th-address.json", fetchData, { revalidateOnFocus: false, revalidateIfStale: false });

  const province = data?.find((p) => p[0] === value.province);
  const district = province?.[1].find((d) => d[0] === value.district);
  const sub = district?.[1].find((s) => s[0] === value.subdistrict);
  const bkk = value.province === "กรุงเทพมหานคร";

  const pick = (patch: Partial<AddressValue>) => onChange({ ...value, ...patch });

  return (
    <Grid columns={{ initial: "1", sm: "2" }} gap="3">
      <Field label="จังหวัด">
        <Select.Root
          name="province"
          autoComplete="address-level1"
          value={province ? value.province : undefined}
          onValueChange={(v) => onChange({ province: v, district: "", subdistrict: "", postcode: "" })}
          disabled={!data}
        >
          <Select.Trigger className={styles.full} placeholder={error ? "โหลดรายชื่อจังหวัดไม่ได้ กรุณารีเฟรช" : data ? "เลือกจังหวัด" : "กำลังโหลด…"} />
          <Select.Content position="popper">
            {data?.map((p) => <Select.Item key={p[0]} value={p[0]}>{p[0]}</Select.Item>)}
          </Select.Content>
        </Select.Root>
      </Field>

      <Field label={bkk ? "เขต" : "อำเภอ"}>
        <Select.Root
          name="district"
          value={district ? value.district : undefined}
          onValueChange={(v) => pick({ district: v, subdistrict: "", postcode: "" })}
          disabled={!province}
        >
          <Select.Trigger className={styles.full} placeholder={province ? `เลือก${bkk ? "เขต" : "อำเภอ"}` : "เลือกจังหวัดก่อน"} />
          <Select.Content position="popper">
            {province?.[1].map((d) => <Select.Item key={d[0]} value={d[0]}>{d[0]}</Select.Item>)}
          </Select.Content>
        </Select.Root>
      </Field>

      <Field label={bkk ? "แขวง" : "ตำบล"}>
        <Select.Root
          name="subdistrict"
          value={sub ? value.subdistrict : undefined}
          onValueChange={(v) => pick({ subdistrict: v, postcode: district?.[1].find((s) => s[0] === v)?.[1] ?? "" })}
          disabled={!district}
        >
          <Select.Trigger className={styles.full} placeholder={district ? `เลือก${bkk ? "แขวง" : "ตำบล"}` : `เลือก${bkk ? "เขต" : "อำเภอ"}ก่อน`} />
          <Select.Content position="popper">
            {district?.[1].map((s) => <Select.Item key={s[0]} value={s[0]}>{s[0]}</Select.Item>)}
          </Select.Content>
        </Select.Root>
      </Field>

      <Field label="รหัสไปรษณีย์">
        <div className={styles.postcode} data-empty={!sub} aria-live="polite">
          {sub ? value.postcode : "เติมให้อัตโนมัติเมื่อเลือกตำบล"}
        </div>
      </Field>
    </Grid>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text as="div" size="2" mb="1" weight="medium">{label}</Text>
      {children}
    </div>
  );
}
