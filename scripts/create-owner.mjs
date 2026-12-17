// สร้างบัญชีเจ้าของร้าน (ครั้งแรก) ผ่าน /api/admin/setup — รหัสผ่านพิมพ์เองแบบซ่อน ไม่ถูกบันทึกในไฟล์ใด
// ใช้: node scripts/create-owner.mjs [http://localhost:3000]
import { createInterface } from "node:readline";

const base = process.argv[2] ?? "http://localhost:3000";

if (!process.stdin.isTTY) {
  console.error("สคริปต์นี้ต้องพิมพ์ตอบ — รันในแอป Terminal โดยตรง หรือสร้างบัญชีที่ " + base + "/admin/setup");
  process.exit(1);
}

function ask(q, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(q)) rl.output.write(s);
        else if (s.includes("\n") || s.includes("\r")) rl.output.write("\n");
        else rl.output.write("*");
      };
    }
    rl.question(q, (a) => {
      rl.close();
      resolve(a.trim());
    });
  });
}

const status = await fetch(`${base}/api/admin/setup-status`).then((r) => r.json()).catch(() => null);
if (!status) {
  console.error(`ติดต่อ ${base} ไม่ได้ — เปิด next dev ไว้ก่อน`);
  process.exit(1);
}
if (!status.needsSetup) {
  console.error("มีบัญชีในระบบแล้ว — ล็อกอินที่ /admin/login หรือเพิ่มผู้ใช้ในหน้า 'ผู้ใช้งาน'");
  process.exit(1);
}

const name = await ask("ชื่อที่แสดง (เช่น ชื่อร้าน/ชื่อคุณ): ");
const username = await ask("ชื่อผู้ใช้สำหรับล็อกอิน (a-z 0-9 . _ -): ");
const password = await ask("รหัสผ่าน (อย่างน้อย 8 ตัว): ", { hidden: true });
const confirm = await ask("ยืนยันรหัสผ่าน: ", { hidden: true });
if (password !== confirm) {
  console.error("รหัสผ่านไม่ตรงกัน");
  process.exit(1);
}
const sampleData = /^y/i.test(await ask("ใส่สินค้าตัวอย่าง 5 รายการด้วยไหม? (y/N): "));

const res = await fetch(`${base}/api/admin/setup`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name, username, password, sampleData }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error("สร้างไม่สำเร็จ:", body.error?.message ?? res.status);
  process.exit(1);
}
console.log(`✓ สร้างบัญชีเจ้าของร้าน "${body.user.name}" (${body.user.username}) แล้ว — ล็อกอินที่ ${base}/admin/login`);
