"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Box, Button, Dialog, Flex, IconButton, TextField } from "@radix-ui/themes";
import { Search } from "lucide-react";

export function SearchDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>
        <IconButton variant="ghost" color="gray" highContrast aria-label="ค้นหา">
          <Search size={20} />
        </IconButton>
      </Dialog.Trigger>
      <Dialog.Content maxWidth="480px" aria-describedby={undefined}>
        <Dialog.Title size="4">ค้นหาสินค้า</Dialog.Title>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            setOpen(false);
            router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
          }}
        >
          <Flex gap="2">
            <Box flexGrow="1">
              <TextField.Root name="q" autoFocus placeholder="เช่น เสื้อยืด, เดรส...">
                <TextField.Slot>
                  <Search size={16} />
                </TextField.Slot>
              </TextField.Root>
            </Box>
            <Button type="submit">ค้นหา</Button>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
