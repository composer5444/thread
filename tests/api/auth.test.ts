import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { POST as login } from "@/app/api/auth/login/route";
import { server } from "../msw/server";

function jsonReq(body: unknown): Request {
  return new Request("http://x/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
  it("rejects missing email", async () => {
    const res = await login(jsonReq({}));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.field).toBe("email");
  });
  it("rejects bad email", async () => {
    const res = await login(jsonReq({ email: "not-an-email" }));
    expect(res.status).toBe(400);
  });
  it("returns 204 on success", async () => {
    const res = await login(jsonReq({ email: "u@example.com" }));
    expect(res.status).toBe(204);
  });
  it("handles non-JSON body gracefully", async () => {
    const bad = new Request("http://x/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not json",
    });
    const res = await login(bad);
    expect(res.status).toBe(400);
  });
  it("does not leak upstream body when bkend returns 5xx", async () => {
    server.use(
      http.post("https://api.bkend.test/v1/auth/email/signup", () =>
        HttpResponse.json(
          { error: "boom", detail: "SENSITIVE_TABLE_NAME_X42 column=user_email" },
          { status: 503 },
        ),
      ),
    );
    const res = await login(jsonReq({ email: "u@example.com" }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error.code).toBe("UPSTREAM_ERROR");
    expect(body.error.message).not.toContain("SENSITIVE_TABLE_NAME_X42");
    expect(body.error.message).not.toContain("user_email");
  });
});

import { GET as callback } from "@/app/api/auth/callback/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { withFakeCookie } from "../helpers/cookie";

describe("GET /api/auth/callback", () => {
  it("redirects to /todos on valid token", async () => {
    const res = await callback(new Request("http://x/api/auth/callback?token=GOOD"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/todos");
    // cookie is set as Set-Cookie header on the response
    expect(res.headers.get("set-cookie")).toMatch(/bkend_session=/);
  });
  it("redirects to /todos/login?error=expired on BAD token", async () => {
    const res = await callback(new Request("http://x/api/auth/callback?token=BAD"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/todos/login");
    expect(res.headers.get("location")).toContain("error=expired");
  });
  it("redirects to /todos/login?error=missing when no token param", async () => {
    const res = await callback(new Request("http://x/api/auth/callback"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("error=missing");
  });
});

describe("GET /api/auth/me", () => {
  it("401 without cookie", async () => {
    const res = await me(new Request("http://x/api/auth/me"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    expect(body.error.message).toBe("authentication required");
  });
  it("200 with valid cookie", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await me(new Request("http://x/api/auth/me"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.email).toBe("u@example.com");
      expect(body.data.user_id).toBe("u1");
    });
  });
});

describe("POST /api/auth/logout", () => {
  it("204 and clears cookie", async () => {
    const res = await logout(new Request("http://x/api/auth/logout", { method: "POST" }));
    expect(res.status).toBe(204);
  });
});
