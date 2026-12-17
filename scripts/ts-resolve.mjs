// ให้ node รันไฟล์ .ts ฝั่ง server ที่ import แบบไม่มีนามสกุลได้ (ใช้กับสคริปต์ seed)
export async function resolve(spec, ctx, next) {
  try {
    return await next(spec, ctx);
  } catch (e) {
    if ((spec.startsWith(".") || spec.startsWith("/")) && !/\.[cm]?[jt]s$/.test(spec)) return next(`${spec}.ts`, ctx);
    throw e;
  }
}
