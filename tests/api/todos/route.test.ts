import { describe, it, expect, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/todos/route";
import { db } from "../../msw/handlers";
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
