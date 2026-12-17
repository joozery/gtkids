import { NextResponse, type NextRequest } from "next/server";

/** หลังบ้าน: ไม่มี cookie session → ไปหน้าเข้าสู่ระบบ (ตรวจสิทธิ์จริงที่ API ทุกครั้ง) */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login" || pathname === "/admin/setup") return NextResponse.next();
  if (!request.cookies.has("gt_admin")) {
    const url = new URL("/admin/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
