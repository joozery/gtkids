import { Flex, Text } from "@radix-ui/themes";
import styles from "./product.module.css";

type Option = { value: string; soldOut?: boolean };

/** ปุ่มเลือกตัวเลือก (สี/ลาย/ไซส์) — ตัวเลือกที่หมดจะขีดฆ่าแต่ยังกดดูได้ */
export function OptionPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: Option[];
  onChange: (v: string) => void;
}) {
  return (
    <Flex direction="column" gap="2">
      <Text size="2" weight="medium">
        {label}
        {value && <Text color="gray" weight="regular">: {value}</Text>}
      </Text>
      <Flex gap="2" wrap="wrap" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={styles.option}
            data-active={o.value === value}
            data-soldout={o.soldOut}
            onClick={() => onChange(o.value)}
          >
            {o.value}
          </button>
        ))}
      </Flex>
    </Flex>
  );
}
