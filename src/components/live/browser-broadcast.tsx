"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Callout, Flex, Text } from "@radix-ui/themes";
import { AlertCircle, Camera, RefreshCw, Square } from "lucide-react";
import styles from "./live.module.css";

type Phase = "idle" | "preview" | "connecting" | "onair";

/** ไลฟ์จากกล้อง/ไมค์ของเครื่องที่เปิดหน้านี้ (มือถือหรือคอม) ส่งเข้า media server ของร้านด้วย WebRTC (WHIP) */
export function BrowserBroadcast({ whipUrl, live, onGoLive }: { whipUrl: string; live: boolean; onGoLive: () => Promise<unknown> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const resourceRef = useRef<string>("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [error, setError] = useState<string>();

  const stopAll = (keepPreview = false) => {
    const pc = pcRef.current;
    pcRef.current = null;
    pc?.close();
    if (resourceRef.current) {
      fetch(resourceRef.current, { method: "DELETE" }).catch(() => {});
      resourceRef.current = "";
    }
    if (!keepPreview) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    }
  };
  useEffect(() => () => stopAll(), []);

  async function openCamera(face = facing) {
    setError(undefined);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: { ideal: 30 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      // กำลังออกอากาศอยู่ → สลับกล้องโดยเปลี่ยน track เดิมไม่ต้องต่อใหม่
      const pc = pcRef.current;
      const vt = stream.getVideoTracks()[0];
      pc?.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(vt);
      setPhase((p) => (p === "idle" ? "preview" : p));
    } catch (e) {
      const name = (e as DOMException).name;
      setError(
        name === "NotAllowedError" ? "ไม่ได้อนุญาตให้ใช้กล้อง/ไมค์ — กดไอคอนแม่กุญแจที่แถบที่อยู่เพื่อเปิดสิทธิ์"
        : name === "NotFoundError" ? "ไม่พบกล้องหรือไมค์ในเครื่องนี้"
        : "เปิดกล้องไม่ได้ (ต้องเปิดผ่าน https และไม่ถูกใช้โดยแอปอื่น)",
      );
    }
  }

  async function flip() {
    const next = facing === "user" ? "environment" : "user";
    setFacing(next);
    await openCamera(next);
  }

  async function goOnAir() {
    const stream = streamRef.current;
    if (!stream) return;
    setError(undefined);
    setPhase("connecting");
    try {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      // จำกัดบิตเรต ให้ผู้ชมหลายคนดูลื่นและไม่กินเน็ตผู้ไลฟ์มากเกินไป
      for (const s of pc.getSenders()) {
        if (s.track?.kind !== "video") continue;
        const params = s.getParameters();
        params.encodings = [{ ...(params.encodings?.[0] ?? {}), maxBitrate: 2_000_000 }];
        await s.setParameters(params).catch(() => {});
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setError("สัญญาณหลุด — กด “หยุดส่งสัญญาณ” แล้วเริ่มใหม่");
          setPhase("preview");
        }
      };
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === "complete") return resolve();
        const t = setTimeout(resolve, 2500);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") {
            clearTimeout(t);
            resolve();
          }
        };
      });
      const res = await fetch(whipUrl, { method: "POST", headers: { "Content-Type": "application/sdp" }, body: pc.localDescription!.sdp });
      if (!res.ok) throw new Error(`เซิร์ฟเวอร์สตรีมตอบกลับ ${res.status}`);
      const loc = res.headers.get("Location");
      if (loc) resourceRef.current = new URL(loc, whipUrl).toString();
      await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });
      if (!live) await onGoLive();
      setPhase("onair");
    } catch (e) {
      stopAll(true);
      setError(`เชื่อมต่อระบบสตรีมไม่ได้: ${(e as Error).message}`);
      setPhase("preview");
    }
  }

  const supported = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  return (
    <div className={styles.cam}>
      <Text size="2" weight="medium">ไลฟ์จากกล้องของเครื่องนี้</Text>
      {!supported && <Callout.Root color="amber"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (ต้องเปิดผ่าน https)</Callout.Text></Callout.Root>}
      {error && <Callout.Root color="red"><Callout.Icon><AlertCircle size={16} /></Callout.Icon><Callout.Text>{error}</Callout.Text></Callout.Root>}
      <video ref={videoRef} muted playsInline autoPlay style={{ display: phase === "idle" ? "none" : "block" }} />
      <Flex gap="2" wrap="wrap">
        {phase === "idle" && <Button type="button" variant="soft" disabled={!supported} onClick={() => openCamera()}><Camera size={14} /> เปิดกล้อง</Button>}
        {phase !== "idle" && <Button type="button" variant="soft" color="gray" onClick={flip}><RefreshCw size={14} /> สลับกล้องหน้า/หลัง</Button>}
        {phase === "preview" && <Button type="button" color="red" onClick={goOnAir}>เริ่มส่งสัญญาณ</Button>}
        {phase === "connecting" && <Button type="button" disabled loading>กำลังเชื่อมต่อ…</Button>}
        {phase === "onair" && <Button type="button" color="gray" onClick={() => { stopAll(true); setPhase("preview"); }}><Square size={14} /> หยุดส่งสัญญาณ</Button>}
        {phase !== "idle" && phase !== "onair" && <Button type="button" variant="ghost" color="gray" onClick={() => { stopAll(); setPhase("idle"); }}>ปิดกล้อง</Button>}
      </Flex>
      <Text size="1" color="gray">
        {phase === "onair" ? "กำลังส่งสัญญาณสด — ผู้ชมเห็นภาพภายในไม่กี่วินาที อย่าปิดหน้านี้ระหว่างไลฟ์ และตั้งจอมือถือไม่ให้ดับ" : "เปิดกล้องดูภาพตัวอย่างก่อน แล้วกด “เริ่มส่งสัญญาณ” (ระบบจะกดเริ่มไลฟ์ให้อัตโนมัติ)"}
      </Text>
    </div>
  );
}
