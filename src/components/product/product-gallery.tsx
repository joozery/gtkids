"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, Flex, VisuallyHidden } from "@radix-ui/themes";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import styles from "./product.module.css";

export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const src = images[active];
  return (
    <Flex direction="column" gap="2">
      <button type="button" className={`${styles.gallery} ${styles.galleryBtn}`} onClick={() => setOpen(true)} aria-label="ดูรูปขยาย">
        {src && <Image src={src} alt={alt} fill preload fetchPriority="high" sizes="(max-width: 1024px) 100vw, 560px" />}
        <span className={styles.zoomHint} aria-hidden><ZoomIn size={16} /> แตะเพื่อขยาย</span>
      </button>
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
      {open && <Lightbox images={images} alt={alt} index={active} onIndex={setActive} onClose={() => setOpen(false)} />}
    </Flex>
  );
}

/** ดูรูปเต็มจอ: ลูกศร/ปัดซ้ายขวาเปลี่ยนรูป · แตะรูปเพื่อซูม 2 เท่า (ลากดูส่วนอื่นได้) · Esc ปิด */
function Lightbox({ images, alt, index, onIndex, onClose }: { images: string[]; alt: string; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const [zoom, setZoom] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const n = images.length;

  const go = useCallback(
    (d: number) => {
      setZoom(false);
      onIndex((index + d + n) % n);
    },
    [index, n, onIndex],
  );

  // ซูมแล้วเริ่มดูจากกลางรูป
  useEffect(() => {
    const el = stage.current;
    if (zoom && el) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
  }, [zoom, index]);

  useEffect(() => {
    if (n < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, n]);

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Content className={styles.lightbox} maxWidth="100vw" aria-describedby={undefined}>
        <VisuallyHidden><Dialog.Title>{alt}</Dialog.Title></VisuallyHidden>
        <button type="button" className={styles.lbClose} onClick={onClose} aria-label="ปิด"><X size={22} /></button>
        <div
          ref={stage}
          className={styles.lbStage}
          data-zoom={zoom}
          onTouchStart={(e) => {
            touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            const s = touch.current;
            touch.current = null;
            if (!s || zoom || n < 2) return;
            const dx = e.changedTouches[0].clientX - s.x;
            const dy = e.changedTouches[0].clientY - s.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- รูปต้นฉบับขนาดใหญ่ ซูม/เลื่อนเอง */}
          <img src={images[index]} alt={alt} className={styles.lbImg} data-zoom={zoom} onClick={() => setZoom((z) => !z)} draggable={false} />
        </div>
        {n > 1 && (
          <>
            <button type="button" className={`${styles.lbNav} ${styles.lbPrev}`} onClick={() => go(-1)} aria-label="รูปก่อนหน้า"><ChevronLeft size={26} /></button>
            <button type="button" className={`${styles.lbNav} ${styles.lbNext}`} onClick={() => go(1)} aria-label="รูปถัดไป"><ChevronRight size={26} /></button>
            <div className={styles.lbBar}>
              {images.map((img, i) => (
                <button key={img} type="button" className={styles.lbDot} data-active={i === index} onClick={() => { setZoom(false); onIndex(i); }} aria-label={`รูปที่ ${i + 1}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- รูปย่อ */}
                  <img src={img} alt="" />
                </button>
              ))}
            </div>
          </>
        )}
        <div className={styles.lbCount}>{index + 1} / {n}{zoom ? " · แตะอีกครั้งเพื่อย่อ" : " · แตะรูปเพื่อซูม"}</div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
