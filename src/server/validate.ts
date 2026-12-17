import { z } from "zod";
import { ApiError } from "./errors";

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const issue = r.error.issues[0];
    const where = issue.path.length ? ` (${issue.path.join(".")})` : "";
    throw new ApiError(400, "invalid_input", `${issue.message}${where}`, r.error.issues);
  }
  return r.data;
}

export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().regex(/^0\d{8,9}$/, "เบอร์โทรไม่ถูกต้อง"));

export { z };
