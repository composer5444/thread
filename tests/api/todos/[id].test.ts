import { describe, it, expect, beforeEach } from "vitest";
import { PATCH, DELETE } from "@/app/api/todos/[id]/route";
import { db } from "../../msw/handlers";
import { withFakeCookie } from "../../helpers/cookie";

beforeEach(() => {
  db.reset();
  db.rows.push({
    id: "id-1", user_id: "u1", title: "a",
    status: "todo", priority: "normal", source_tool: "manual",
    sort_order: 1024,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  });
});

function jsonReq(method: string, body?: unknown): Request {
  return new Request("http://x", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("PATCH /api/todos/[id]", () => {
  it("401 without cookie", async () => {
    const res = await PATCH(jsonReq("PATCH", { title: "b" }), {
      params: Promise.resolve({ id: "id-1" }),
    });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    expect(body.error.message).toBe("authentication required");
  });

  it("404 for unknown id", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { title: "new" }), {
        params: Promise.resolve({ id: "nope" }),
      });
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
    });
  });

  it("returns 404 when row belongs to another user (no info leak)", async () => {
    // Seed a row owned by u2. MSW's GET returns all rows so the route
    // handler's ownership check is exercised (defence-in-depth).
    db.rows.push({
      id: "id-other", user_id: "u2", title: "other-user's todo",
      status: "todo", priority: "normal", source_tool: "manual",
      sort_order: 2048,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { title: "hack" }), {
        params: Promise.resolve({ id: "id-other" }),
      });
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
      expect(body.error.message).toBe("todo not found");
      // Row must be unchanged — title still the seeded value.
      const row = db.rows.find((r) => r.id === "id-other");
      expect(row?.title).toBe("other-user's todo");
    });
  });

  it("400 on invalid status enum", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { status: "wrong" }), {
        params: Promise.resolve({ id: "id-1" }),
      });
      expect(res.status).toBe(400);
    });
  });

  it("sets completed_at when transitioning to done", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { status: "done" }), {
        params: Promise.resolve({ id: "id-1" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe("done");
      expect(body.data.completed_at).toBeTruthy();
      expect(typeof body.data.completed_at).toBe("string");
    });
  });

  it("clears completed_at when leaving done", async () => {
    db.rows[0].status = "done";
    db.rows[0].completed_at = "2026-04-15T00:00:00Z";
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { status: "todo" }), {
        params: Promise.resolve({ id: "id-1" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe("todo");
      expect(body.data.completed_at).toBeNull();
    });
  });

  it("updates arbitrary field without touching completed_at", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(jsonReq("PATCH", { title: "renamed" }), {
        params: Promise.resolve({ id: "id-1" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.title).toBe("renamed");
      expect(body.data.completed_at).toBeUndefined();  // was never set
    });
  });

  it("clears clearable fields when PATCH sends null", async () => {
    // Seed row with due_date + artifact_url + description set.
    db.rows[0].due_date = "2026-04-20";
    db.rows[0].artifact_url = "https://example.com/a";
    db.rows[0].description = "initial note";
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await PATCH(
        jsonReq("PATCH", { due_date: null, artifact_url: null, description: null }),
        { params: Promise.resolve({ id: "id-1" }) },
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.due_date).toBeNull();
      expect(body.data.artifact_url).toBeNull();
      expect(body.data.description).toBeNull();
      // And verify the row in db is actually cleared, not just the response.
      const row = db.rows.find((r) => r.id === "id-1");
      expect(row?.due_date).toBeNull();
      expect(row?.artifact_url).toBeNull();
      expect(row?.description).toBeNull();
    });
  });
});

describe("DELETE /api/todos/[id]", () => {
  it("401 without cookie", async () => {
    const res = await DELETE(jsonReq("DELETE"), {
      params: Promise.resolve({ id: "id-1" }),
    });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    expect(body.error.message).toBe("authentication required");
  });

  it("204 on successful delete", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await DELETE(jsonReq("DELETE"), {
        params: Promise.resolve({ id: "id-1" }),
      });
      expect(res.status).toBe(204);
      expect(db.rows).toHaveLength(0);
    });
  });

  it("204 idempotent — missing id still returns 204", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await DELETE(jsonReq("DELETE"), {
        params: Promise.resolve({ id: "nope" }),
      });
      expect(res.status).toBe(204);
    });
  });

  it("returns 204 and does NOT delete when row belongs to another user", async () => {
    // Seed a row owned by u2. The idempotent + no-info-leak contract
    // means we return 204 without actually deleting.
    db.rows.push({
      id: "id-other", user_id: "u2", title: "other-user's todo",
      status: "todo", priority: "normal", source_tool: "manual",
      sort_order: 2048,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await DELETE(jsonReq("DELETE"), {
        params: Promise.resolve({ id: "id-other" }),
      });
      expect(res.status).toBe(204);
      // Row must still exist — we refused to delete someone else's row.
      const row = db.rows.find((r) => r.id === "id-other");
      expect(row).toBeDefined();
      expect(row?.user_id).toBe("u2");
    });
  });
});
