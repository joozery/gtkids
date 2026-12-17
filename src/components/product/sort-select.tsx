"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@radix-ui/themes";
import { sortOptions, type SortKey } from "@/lib/product-query";

export function SortSelect({ value }: { value: SortKey }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <Select.Root
      value={value}
      onValueChange={(next) => {
        const sp = new URLSearchParams(params.toString());
        if (next === "recommended") sp.delete("sort");
        else sp.set("sort", next);
        const s = sp.toString();
        router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
      }}
    >
      <Select.Trigger aria-label="เรียงลำดับ" />
      <Select.Content>
        {Object.entries(sortOptions).map(([k, label]) => (
          <Select.Item key={k} value={k}>{label}</Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
