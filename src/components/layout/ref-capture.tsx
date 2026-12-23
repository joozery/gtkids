"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { captureRef } from "@/lib/ref";

/** เห็น ?ref=รหัส ในลิงก์ → จำไว้ว่าลูกค้ามาจากนายหน้าคนไหน (ไม่แสดงอะไรบนหน้า) */
export function RefCapture() {
  const ref = useSearchParams().get("ref");
  useEffect(() => {
    if (ref) void captureRef(ref);
  }, [ref]);
  return null;
}
