import type { NextConfig } from "next";

// รูปสินค้าบน Cloudflare R2 (โดเมนสาธารณะของ bucket หรือ custom domain)
const r2 = process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL) : null;

const nextConfig: NextConfig = {
  // แยกโฟลเดอร์ build สำหรับทดสอบ ไม่ให้ชนกับ next dev ที่รันอยู่
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Serve smaller modern formats for product/hero images
    formats: ["image/avif", "image/webp"],
    remotePatterns: r2
      ? [{ protocol: r2.protocol === "http:" ? "http" : "https", hostname: r2.hostname, pathname: `${r2.pathname.replace(/\/$/, "")}/**` }]
      : [],
  },
  experimental: {
    // Project lives on an external USB drive: Turbopack's dev cache writes
    // retrigger the watcher and cause a reload loop.
    turbopackFileSystemCacheForDev: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
