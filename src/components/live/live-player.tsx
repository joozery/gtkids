"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./live.module.css";

export type Playback = { type: "hls" | "iframe"; src: string } | null;

/** เล่นไลฟ์: iframe (YouTube/Facebook) หรือ HLS (.m3u8) — ถ้ายังไม่มีสัญญาณจะลองใหม่เองทุก 4 วินาที */
export function LivePlayer({ playback }: { playback: NonNullable<Playback> }) {
  if (playback.type === "iframe") {
    return <iframe src={playback.src} title="ไลฟ์สด" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />;
  }
  return <HlsPlayer src={playback.src} />;
}

function HlsPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [waiting, setWaiting] = useState(true);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let stop = false;
    let hls: { destroy: () => void } | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const start = async () => {
      if (stop) return;
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = src;
        video.play().catch(() => {});
        return;
      }
      const { default: Hls } = await import("hls.js");
      if (stop || !Hls.isSupported()) return;
      const h = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 3 });
      hls = h;
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (!d.fatal) return;
        setWaiting(true);
        h.destroy();
        hls = undefined;
        retry = setTimeout(start, 4000);
      });
      h.loadSource(src);
      h.attachMedia(video);
      video.play().catch(() => {});
    };
    start();

    const onPlaying = () => setWaiting(false);
    // ภาพแนวตั้ง (ไลฟ์จากมือถือ) เต็มจอ / ภาพแนวนอนไม่ตัดขอบ
    const onMeta = () => {
      video.style.objectFit = video.videoHeight > video.videoWidth ? "cover" : "contain";
    };
    const onError = () => {
      setWaiting(true);
      retry = setTimeout(start, 4000);
    };
    video.addEventListener("playing", onPlaying);
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("error", onError);
    return () => {
      stop = true;
      clearTimeout(retry);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("error", onError);
      hls?.destroy();
    };
  }, [src]);

  return (
    <>
      <video ref={ref} muted={muted} autoPlay playsInline />
      {waiting ? (
        <div className={styles.idle} style={{ pointerEvents: "none" }}>
          <b>กำลังรอสัญญาณไลฟ์…</b>
          <small>ภาพจะขึ้นเองเมื่อเริ่มส่งสัญญาณ</small>
        </div>
      ) : (
        muted && (
          <button type="button" className={styles.unmute} onClick={() => setMuted(false)}>
            🔇 แตะเพื่อเปิดเสียง
          </button>
        )
      )}
    </>
  );
}
