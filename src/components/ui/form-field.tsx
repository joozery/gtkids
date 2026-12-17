import type { ComponentProps } from "react";
import { Text, TextArea, TextField } from "@radix-ui/themes";

type FieldProps = { label: string } & ComponentProps<typeof TextField.Root>;

export function FormField({ label, ...props }: FieldProps) {
  return (
    <label>
      <Text as="div" size="2" mb="1" weight="medium">{label}</Text>
      <TextField.Root {...props} />
    </label>
  );
}

type AreaProps = { label: string } & ComponentProps<typeof TextArea>;

export function FormTextArea({ label, ...props }: AreaProps) {
  return (
    <label>
      <Text as="div" size="2" mb="1" weight="medium">{label}</Text>
      <TextArea {...props} />
    </label>
  );
}
