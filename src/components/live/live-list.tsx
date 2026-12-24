"use client";

import { Container, Heading, Text } from "@radix-ui/themes";
import { LiveCard, useLiveNow } from "./live-cards";
import styles from "./live.module.css";

export function LiveList() {
  const { data } = useLiveNow();
  return (
    <Container size="4" px="4" py="6">
      <Heading size="6" mb="1">ไลฟ์ขายของ</Heading>
      <Text as="p" size="2" color="gray" mb="4">ดูไลฟ์สด เลือกสินค้าที่ปักไว้ แล้วสั่งซื้อได้ทันที</Text>
      {!data ? (
        <Text color="gray">กำลังโหลด…</Text>
      ) : data.lives.length ? (
        <div className={styles.lgrid}>{data.lives.map((l) => <LiveCard key={l.id} l={l} />)}</div>
      ) : (
        <div className={styles.empty}>
          <Text as="p" size="3" weight="medium">ตอนนี้ยังไม่มีไลฟ์</Text>
          <Text as="p" size="2" color="gray">กลับมาดูใหม่ตอนร้านเริ่มไลฟ์นะคะ</Text>
        </div>
      )}
    </Container>
  );
}
