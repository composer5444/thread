import { cookies } from "next/headers";
import type { Todo } from "@/lib/types/todo";

// SESSION_COOKIE is the single source of truth for the auth cookie name.
// Route handlers import this constant and write/delete the cookie directly
// on the NextResponse (App Router idiom — see
// next/docs/01-app/03-api-reference/03-file-conventions/proxy.md).

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SessionUser {
  email: string;
  user_id: string;
}

interface BkendUserRaw {
  id: string;
  email: string;
  [k: string]: unknown;
}

interface MagicCallbackResponse {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  expiresIn: number;
  user: BkendUserRaw;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SESSION_COOKIE = "bkend_session";
const REQUEST_TIMEOUT_MS = 5000;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/**
 * Thrown by bkend.* data calls when the upstream responds with a non-ok
 * status, or when the request aborts due to the 5s timeout. The `status`
 * field lets route handlers distinguish 4xx (unexpected from our own
 * trusted backend → internal error) from 5xx/timeout (upstream outage →
 * 502 UPSTREAM_ERROR per spec §4).
 *
 * Non-`BkendError` throws from this module (e.g. `getEnv` failure, malformed
 * JSON body) are legitimate 500s and should be mapped to INTERNAL_ERROR by
 * callers.
 */
export class BkendError extends Error {
  constructor(
    message: string,
    public readonly status: number | "timeout" | "unknown",
  ) {
    super(message);
    this.name = "BkendError";
  }
}

// ---------------------------------------------------------------------------
// Env (lazy — checked inside bkendFetch so Next.js build doesn't fail at import)
// ---------------------------------------------------------------------------

function getEnv(): { baseUrl: string; apiKey: string } {
  const baseUrl = process.env.BKEND_BASE_URL;
  const apiKey = process.env.BKEND_PUBLISHABLE_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error(
      "bkend env missing: BKEND_BASE_URL and BKEND_PUBLISHABLE_KEY must be set",
    );
  }
  return { baseUrl, apiKey };
}

// ---------------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------------

async function getAccessToken(): Promise<string | null> {
  const c = await cookies();
  return c.get(SESSION_COOKIE)?.value ?? null;
}

// ---------------------------------------------------------------------------
// Fetch core
// ---------------------------------------------------------------------------

interface BkendFetchOpts {
  /** When false, skip the Authorization header (e.g., magic-link endpoints). */
  auth?: boolean;
}

async function bkendFetch(
  path: string,
  init: RequestInit = {},
  opts: BkendFetchOpts = {},
): Promise<Response> {
  const { baseUrl, apiKey } = getEnv();
  const sendAuth = opts.auth !== false;

  const headers: Record<string, string> = {
    "X-API-Key": apiKey,
    "Content-Type": "application/json",
  };

  // Merge any caller-supplied headers (lowercased keys take precedence below).
  if (init.headers) {
    const existing = new Headers(init.headers);
    existing.forEach((value, key) => {
      headers[key] = value;
    });
  }

  if (sendAuth) {
    const token = await getAccessToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
    return res;
  } catch (e) {
    // Timeout: our AbortController fired. Check signal.aborted rather than
    // `e.name === "AbortError"` because the latter varies across runtimes
    // (node undici surfaces a DOMException named "AbortError"; older shims
    // throw a TypeError). signal.aborted is the canonical signal.
    if (controller.signal.aborted) {
      throw new BkendError("request timeout", "timeout");
    }
    // Network errors (DNS, refused connection, TLS) — surface as BkendError
    // with status "unknown" so route handlers can still map them to 502.
    throw new BkendError((e as Error).message || "network error", "unknown");
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function unwrapObject(body: unknown): unknown {
  if (body && typeof body === "object" && "data" in (body as Record<string, unknown>)) {
    return (body as { data: unknown }).data;
  }
  return body;
}

function unwrapArray(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && "data" in (body as Record<string, unknown>)) {
    const d = (body as { data: unknown }).data;
    if (Array.isArray(d)) return d;
  }
  return [];
}

async function errorFor(res: Response, fallback: string): Promise<BkendError> {
  let detail = "";
  try {
    const body = await res.text();
    if (body) detail = `: ${body.slice(0, 300)}`;
  } catch {
    // ignore
  }
  return new BkendError(`${fallback} (${res.status})${detail}`, res.status);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const bkend = {
  async requestMagicLink(email: string): Promise<void> {
    const callbackUrl =
      (process.env.APP_BASE_URL ?? "http://localhost:3000") + "/api/auth/callback";
    const res = await bkendFetch(
      "/v1/auth/email/signup",
      {
        method: "POST",
        body: JSON.stringify({ method: "magiclink", email, callbackUrl }),
      },
      { auth: false },
    );
    if (!res.ok) {
      throw await errorFor(res, "magic-link request failed");
    }
  },

  async exchangeMagicToken(
    token: string,
  ): Promise<{ accessToken: string; expiresIn: number; user: SessionUser }> {
    const res = await bkendFetch(
      "/v1/auth/email/callback",
      {
        method: "POST",
        body: JSON.stringify({ token }),
      },
      { auth: false },
    );
    if (!res.ok) {
      throw await errorFor(res, "magic-link exchange failed");
    }
    const body = (await readJson(res)) as MagicCallbackResponse | null;
    if (!body || !body.accessToken || !body.user) {
      throw new Error("magic-link exchange returned malformed body");
    }
    return {
      accessToken: body.accessToken,
      expiresIn: body.expiresIn,
      user: { email: body.user.email, user_id: body.user.id },
    };
  },

  async me(): Promise<SessionUser | null> {
    const token = await getAccessToken();
    if (!token) return null;
    const res = await bkendFetch("/v1/auth/me", { method: "GET" });
    if (res.status === 401) return null;
    if (!res.ok) {
      throw await errorFor(res, "session lookup failed");
    }
    const raw = unwrapObject(await readJson(res)) as BkendUserRaw | null;
    if (!raw || !raw.id || !raw.email) return null;
    return { email: raw.email, user_id: raw.id };
  },

  async listTodos(filter?: { source_tool?: string }): Promise<Todo[]> {
    let path = "/v1/data/todos";
    if (filter?.source_tool) {
      const qs = new URLSearchParams();
      qs.set("filter[source_tool]", filter.source_tool);
      path += `?${qs.toString()}`;
    }
    const res = await bkendFetch(path, { method: "GET" });
    if (!res.ok) {
      throw await errorFor(res, "listTodos failed");
    }
    const rows = unwrapArray(await readJson(res));
    return rows as unknown as Todo[];
  },

  async createTodo(row: Record<string, unknown>): Promise<Todo> {
    const res = await bkendFetch("/v1/data/todos", {
      method: "POST",
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      throw await errorFor(res, "createTodo failed");
    }
    const obj = unwrapObject(await readJson(res));
    return obj as unknown as Todo;
  },

  async patchTodo(
    id: string,
    patch: Record<string, unknown>,
  ): Promise<Todo | null> {
    const res = await bkendFetch(`/v1/data/todos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw await errorFor(res, "patchTodo failed");
    }
    const obj = unwrapObject(await readJson(res));
    return obj as unknown as Todo;
  },

  async deleteTodo(id: string): Promise<void> {
    const res = await bkendFetch(`/v1/data/todos/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    // 204 No Content on success; 404 treated as already-gone (idempotent).
    if (res.status === 204 || res.status === 404) return;
    if (!res.ok) {
      throw await errorFor(res, "deleteTodo failed");
    }
  },
};
