import { NextResponse } from "next/server";
import { bkend, SESSION_COOKIE } from "@/lib/bkend";

// Tests expect 302 (classic "Found"). NextResponse.redirect defaults to 307;
// the second arg is a status override per next/dist/server/web/spec-extension/response.d.ts.
// Cookie is written directly to the redirect response via the ResponseCookies API
// (idiomatic App Router pattern — see next/docs/01-app/03-api-reference/03-file-conventions/proxy.md).

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/todos/login?error=missing", url), 302);
  }
  try {
    const { accessToken, expiresIn } = await bkend.exchangeMagicToken(token);
    const res = NextResponse.redirect(new URL("/todos", url), 302);
    res.cookies.set({
      name: SESSION_COOKIE,
      value: accessToken,
      httpOnly: true,
      // Spec §2: HttpOnly + Secure + SameSite=Lax unconditional. Modern
      // browsers treat localhost as a secure context, so Secure cookies
      // work over http://localhost during dev. Defence-in-depth for any
      // non-localhost HTTP dev host (cookie won't transmit — correct).
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn,
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL("/todos/login?error=expired", url), 302);
  }
}
