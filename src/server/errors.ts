import type { ContentfulStatusCode } from "hono/utils/http-status";

export class ApiError extends Error {
  status: ContentfulStatusCode;
  code: string;
  details?: unknown;

  constructor(status: ContentfulStatusCode, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what = "ข้อมูล") => new ApiError(404, "not_found", `ไม่พบ${what}`);
export const badRequest = (message: string, details?: unknown) => new ApiError(400, "bad_request", message, details);
