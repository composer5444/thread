import { describe, it, expect, beforeEach } from "vitest";
import { http, HttpResponse } from "msw";
import { GET, POST } from "@/app/api/todos/route";
import { db } from "../../msw/handlers";
import { server } from "../../msw/server";
import { withFakeCookie } from "../../helpers/cookie";

beforeEach(() => { db.reset(); });

function req(url: string, init?: RequestInit): Request {
  return new Request(url, init);
}

describe("GET /api/todos", () => {
  it("401 without cookie", async () => {
    const res = await GET(req("http://x/api/todos"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    // M8 — spec §4: every error envelope must include `message`.
    expect(body.error.message).toBe("authentication required");
  });

  it("400 VALIDATION_ERROR on invalid ?source=", async () => {
    // M1 — spec §3 defines SourceTool enum as manual|hospital-blog|shortform|threads.
    // Unknown values must be rejected before reaching bkend.
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos?source=bogus"));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.field).toBe("source");
      expect(typeof body.error.message).toBe("string");
    });
  });

  it("treats ?source= (empty) as absent — 200 with all rows", async () => {
    db.rows.push(
      { id: "id-1", user_id: "u1", title: "a", status: "todo", priority: "normal", source_tool: "manual", sort_order: 1024, created_at: "", updated_at: "" },
      { id: "id-2", user_id: "u1", title: "b", status: "todo", priority: "normal", source_tool: "hospital-blog", sort_order: 2048, created_at: "", updated_at: "" },
    );
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos?source="));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(2);
    });
  });
  it("200 returns rows when authed", async () => {
    db.rows.push({
      id: "id-1", user_id: "u1", title: "a",
      status: "todo", priority: "normal", source_tool: "manual",
      sort_order: 1024,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(1);
      expect(body.data[0].title).toBe("a");
    });
  });
  it("passes source filter to bkend", async () => {
    db.rows.push(
      { id: "id-1", user_id: "u1", title: "a", status: "todo", priority: "normal", source_tool: "manual", sort_order: 1024, created_at: "", updated_at: "" },
      { id: "id-2", user_id: "u1", title: "b", status: "todo", priority: "normal", source_tool: "hospital-blog", sort_order: 2048, created_at: "", updated_at: "" },
    );
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos?source=hospital-blog"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(1);
      expect(body.data[0].source_tool).toBe("hospital-blog");
    });
  });
});

describe("POST /api/todos", () => {
  it("401 without cookie", async () => {
    const res = await POST(req("http://x/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "x" }),
    }));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    expect(body.error.message).toBe("authentication required");
  });
  it("400 on empty title", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(req("http://x/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "" }),
      }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.field).toBe("title");
    });
  });
  it("creates with sort_order = 1024 in empty column", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(req("http://x/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "first" }),
      }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.sort_order).toBe(1024);
      expect(body.data.status).toBe("todo");
      expect(body.data.priority).toBe("normal");
      expect(body.data.source_tool).toBe("manual");
      expect(body.data.title).toBe("first");
    });
  });
  it("creates with sort_order = max+1024 when column has rows", async () => {
    db.rows.push(
      { id: "id-1", user_id: "u1", title: "a", status: "todo", priority: "normal", source_tool: "manual", sort_order: 1024, created_at: "", updated_at: "" },
      { id: "id-2", user_id: "u1", title: "b", status: "todo", priority: "normal", source_tool: "manual", sort_order: 2048, created_at: "", updated_at: "" },
      { id: "id-3", user_id: "u1", title: "c", status: "doing", priority: "normal", source_tool: "manual", sort_order: 500, created_at: "", updated_at: "" },
    );
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(req("http://x/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "new todo", status: "todo" }),
      }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.sort_order).toBe(3072);  // max in "todo" column is 2048, + 1024
    });
  });
  it("400 on invalid source_tool enum", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(req("http://x/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "x", source_tool: "invalid" }),
      }));
      expect(res.status).toBe(400);
    });
  });
});

// D5 — distinguish bkend 4xx (unexpected from our own trusted backend → 500)
// from 5xx/timeout (upstream outage → 502 per spec §4).
describe("GET /api/todos — bkend error mapping (D5)", () => {
  it("bkend 5xx → 502 UPSTREAM_ERROR (does NOT leak upstream body)", async () => {
    // The upstream body contains a recognizable token; the client response
    // must be sanitized so the token never appears in `error.message`
    // (spec §4 no-info-leak principle, extended to upstream bodies).
    server.use(
      http.get("https://api.bkend.test/v1/data/todos", () =>
        HttpResponse.json(
          { error: "boom", detail: "SENSITIVE_TABLE_NAME_X42 column=user_email" },
          { status: 503 },
        ),
      ),
    );
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos"));
      expect(res.status).toBe(502);
      const body = await res.json();
      expect(body.error.code).toBe("UPSTREAM_ERROR");
      expect(typeof body.error.message).toBe("string");
      // Client body must NOT contain the upstream response fragment.
      expect(body.error.message).not.toContain("SENSITIVE_TABLE_NAME_X42");
      expect(body.error.message).not.toContain("user_email");
    });
  });

  it("bkend 4xx → 500 UPSTREAM_ERROR (does NOT leak upstream status or body)", async () => {
    server.use(
      http.get("https://api.bkend.test/v1/data/todos", () =>
        HttpResponse.json(
          { error: "bad request", hint: "SENSITIVE_TABLE_NAME_X42 conflict" },
          { status: 400 },
        ),
      ),
    );
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await GET(req("http://x/api/todos"));
      // 4xx from bkend is unexpected (we control the queries) — surface as
      // 500 with UPSTREAM_ERROR code so clients don't see a foreign 400.
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error.code).toBe("UPSTREAM_ERROR");
      // Client body must NOT contain the upstream response fragment.
      expect(body.error.message).not.toContain("SENSITIVE_TABLE_NAME_X42");
    });
  });
});
