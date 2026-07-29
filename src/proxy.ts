import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE, safeEqual, sessionToken } from "@/lib/auth";

export default async function proxy(request: NextRequest) {
  const passcode = process.env.APP_PASSCODE;

  // If no passcode is configured, don't lock anyone out — fail open in dev
  // rather than making the app unusable when .env is incomplete.
  if (!passcode) return NextResponse.next();

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (cookie && safeEqual(cookie, await sessionToken(passcode))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Everything except:
     * - /login and the login API (else we'd redirect-loop)
     * - Next internals and static assets
     */
    "/((?!login|api/login|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.*\\.png).*)",
  ],
};
