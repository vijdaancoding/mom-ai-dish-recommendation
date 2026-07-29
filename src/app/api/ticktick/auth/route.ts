import { NextResponse } from "next/server";

import { authorizeUrl, isConfigured } from "@/lib/ticktick";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isConfigured()) {
    return NextResponse.json(
      {
        error:
          "TickTick is not configured. Set TICKTICK_CLIENT_ID, TICKTICK_CLIENT_SECRET and TICKTICK_REDIRECT_URI.",
      },
      { status: 500 },
    );
  }

  const state = crypto.randomUUID();
  const response = NextResponse.redirect(authorizeUrl(state));
  response.cookies.set("ticktick_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  // `request` is unused beyond satisfying the handler signature.
  void request;
  return response;
}
