"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "./portal.module.css";

export function CodeChip({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={styles.codeChip} onClick={() => navigator.clipboard.writeText(code).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })} aria-label="คัดลอกรหัสนายหน้า">
      <span>รหัสของคุณ</span><b>{code}</b>{ok ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}


