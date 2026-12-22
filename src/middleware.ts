import { NextRequest, NextResponse } from "next/server";
import { APP_CONFIG } from "@/config/app";
import { verifySessionToken } from "@/lib/auth/jwt";

const ADMIN_ONLY_PREFIXES = ["/students", "/settings"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(APP_CONFIG.sessionCookieName)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const isAdminOnly = ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isAdminOnly && !session) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/students/:path*", "/settings/:path*"],
};
