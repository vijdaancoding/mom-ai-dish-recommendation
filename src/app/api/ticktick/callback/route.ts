import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { exchangeCode } from "@/lib/ticktick";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const target = new URL("/pantry", request.url);

  if (error) {
    target.searchParams.set("ticktick", `error:${error}`);
    return NextResponse.redirect(target);
  }
  if (!code) {
    target.searchParams.set("ticktick", "error:no_code");
    return NextResponse.redirect(target);
  }

  const expected = (await cookies()).get("ticktick_state")?.value;
  if (!expected || expected !== state) {
    target.searchParams.set("ticktick", "error:state_mismatch");
    return NextResponse.redirect(target);
  }

  try {
    await exchangeCode(code);
    target.searchParams.set("ticktick", "connected");
  } catch (err) {
    console.error("TickTick callback failed", err);
    target.searchParams.set("ticktick", "error:exchange_failed");
  }

  const response = NextResponse.redirect(target);
  response.cookies.delete("ticktick_state");
  return response;
}
