"use client";

import Image from "next/image";
import { useState } from "react";
import { Flex } from "@radix-ui/themes";
import styles from "./product.module.css";

export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const src = images[active];
  return (
    <Flex direction="column" gap="2">
      <div className={styles.gallery}>
        {src && <Image src={src} alt={alt} fill preload fetchPriority="high" sizes="(max-width: 1024px) 100vw, 560px" />}
      </div>
      {images.length > 1 && (
        <Flex gap="2" wrap="wrap">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              className={styles.thumb}
              data-active={i === active}
              onClick={() => setActive(i)}
              aria-label={`รูปที่ ${i + 1}`}
            >
              <Image src={img} alt="" fill sizes="64px" />
            </button>
          ))}
        </Flex>
      )}
    </Flex>
  );
}
