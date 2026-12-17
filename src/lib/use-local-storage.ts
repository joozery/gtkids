"use client";

import { useCallback, useEffect, useState } from "react";

/** state ที่จำไว้ใน localStorage (คืนค่าเดิมเมื่อกลับมาเปิดใหม่) */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate once from storage
      if (raw) setValue(JSON.parse(raw));
    } catch {
      // ignore
    }
    setReady(true);
  }, [key]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          localStorage.setItem(key, JSON.stringify(v));
        } catch {
          // storage full / private mode
        }
        return v;
      });
    },
    [key],
  );

  const clear = useCallback(() => {
    localStorage.removeItem(key);
    setValue(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial is a constant default
  }, [key]);

  return [value, set, { ready, clear }] as const;
}
