import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/bkend";

// Clear the session cookie on the response. ResponseCookies.delete writes a
// Set-Cookie with Max-Age=0 on the outgoing response (idiomatic App Router).

export async function POST(): Promise<Response> {
  const res = new NextResponse(null, { status: 204 });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
