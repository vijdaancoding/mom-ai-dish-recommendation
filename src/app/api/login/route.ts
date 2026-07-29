import { NextResponse } from "next/server";

import { SESSION_COOKIE, sessionToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) {
    return NextResponse.json({ ok: true });
  }

  const form = await request.formData();
  const submitted = String(form.get("passcode") ?? "");
  const next = String(form.get("next") ?? "/") || "/";

  if (submitted !== passcode) {
    const url = new URL("/login", request.url);
    url.searchParams.set("error", "1");
    url.searchParams.set("next", next);
    return NextResponse.redirect(url, { status: 303 });
  }

  // Only allow same-origin relative paths, so ?next= can't be used to bounce
  // someone off to another site after they authenticate.
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  const response = NextResponse.redirect(new URL(target, request.url), {
    status: 303,
  });
  response.cookies.set(SESSION_COOKIE, await sessionToken(passcode), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
