"use client";

import { useState } from "react";
import { Button } from "@radix-ui/themes";
import { Check, Copy } from "lucide-react";
import styles from "./live.module.css";

export function CopyBox({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className={styles.copyBox}>
      <span title={value}>{value}</span>
      <Button size="1" variant="soft" aria-label={`คัดลอก${label}`} onClick={() => navigator.clipboard.writeText(value).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); })}>
        {ok ? <Check size={14} /> : <Copy size={14} />} {ok ? "แล้ว" : "คัดลอก"}
      </Button>
    </div>
  );
}
