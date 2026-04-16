import { NextResponse } from "next/server";
import { BkendError } from "@/lib/bkend";

/**
 * Maps any caught error from a bkend-backed route into a NextResponse
 * with a client-safe, non-leaky `error.message`.
 *
 * Why sanitize: `BkendError.message` contains the verbatim upstream
 * response body (up to 300 chars, see lib/bkend.ts `errorFor`). That
 * payload can include internal details (table names, column hints,
 * conflicting row fields, tokens, stack traces) that must not reach the
 * client. Spec §4 sets the precedent with "404 NOT_FOUND — no info
 * leak"; the same principle applies to upstream bodies.
 *
 * The full diagnostic `e.message` + stack is preserved via `console.error`
 * so server logs retain debugging detail. Status codes and error `code`
 * values are unchanged from Bundle C/D5.
 *
 * Placed under `app/api/_lib/` (not `lib/`) because it imports
 * `next/server`, which is app-layer only. The leading underscore is the
 * Next.js App Router convention for private folders that are NOT routable
 * (see next/docs/01-app/03-api-reference/04-file-conventions/private-folders.md).
 */
export function mapUpstreamError(e: unknown, route: string): NextResponse {
  if (e instanceof BkendError) {
    console.error(`[bkend] upstream error (${route})`, e);
    const is5xxOrTimeout =
      e.status === "timeout" ||
      e.status === "unknown" ||
      (typeof e.status === "number" && e.status >= 500);
    return NextResponse.json(
      {
        error: {
          code: "UPSTREAM_ERROR",
          message: is5xxOrTimeout
            ? "upstream service unavailable"
            : "upstream request failed",
        },
      },
      { status: is5xxOrTimeout ? 502 : 500 },
    );
  }
  console.error(`[api] internal error (${route})`, e);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "internal server error" } },
    { status: 500 },
  );
}
