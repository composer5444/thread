import { describe, it, expect } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";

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
});
