import { describe, it, expect, beforeEach } from "vitest";
import { POST } from "@/app/api/todos/reorder/route";
import { db } from "../../msw/handlers";
import { withFakeCookie } from "../../helpers/cookie";

// Zod v4 z.uuid() enforces RFC 4122 version/variant bits, so we use a
// valid UUIDv4-shaped pair rather than the repeating-digit placeholders
// from the spec (which zod rejects as invalid UUID).
const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-9222-222222222222";

beforeEach(() => {
  db.reset();
  db.rows.push({
    id: UUID_1, user_id: "u1", title: "a",
    status: "todo", priority: "normal", source_tool: "manual",
    sort_order: 1024,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  });
});

function jsonReq(body: unknown): Request {
  return new Request("http://x/api/todos/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/todos/reorder", () => {
  it("401 without cookie", async () => {
    const res = await POST(jsonReq({ id: UUID_1, status: "doing", sort_order: 2048 }));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHENTICATED");
    expect(body.error.message).toBe("authentication required");
  });

  it("400 on invalid payload (bad status)", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_1, status: "wrong", sort_order: 2048 }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  it("400 on invalid payload (negative sort_order)", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_1, status: "todo", sort_order: -1 }));
      expect(res.status).toBe(400);
    });
  });

  it("400 on invalid payload (non-uuid id)", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: "not-a-uuid", status: "todo", sort_order: 1024 }));
      expect(res.status).toBe(400);
    });
  });

  it("404 for unknown id", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_2, status: "doing", sort_order: 2048 }));
      expect(res.status).toBe(404);
    });
  });

  it("returns 404 when row belongs to another user (no info leak)", async () => {
    // Seed a row owned by u2 with UUID_2. Authenticated as u1.
    db.rows.push({
      id: UUID_2, user_id: "u2", title: "other-user's todo",
      status: "todo", priority: "normal", source_tool: "manual",
      sort_order: 2048,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_2, status: "done", sort_order: 9999 }));
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
      expect(body.error.message).toBe("todo not found");
      // Row must be unchanged.
      const row = db.rows.find((r) => r.id === UUID_2);
      expect(row?.status).toBe("todo");
      expect(row?.sort_order).toBe(2048);
    });
  });

  it("updates status and sort_order", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_1, status: "doing", sort_order: 2048 }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe("doing");
      expect(body.data.sort_order).toBe(2048);
    });
  });

  it("sets completed_at when status flips to done", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_1, status: "done", sort_order: 1024 }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe("done");
      expect(body.data.completed_at).toBeTruthy();
    });
  });

  it("clears completed_at when status leaves done", async () => {
    db.rows[0].status = "done";
    db.rows[0].completed_at = "2026-04-10T00:00:00Z";
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(jsonReq({ id: UUID_1, status: "todo", sort_order: 1024 }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.completed_at).toBeNull();
    });
  });
});

// M5 — spec §3 "gap < 1 → rebalance the entire column to 1024, 2048, …
// in a single transaction". When the client sends a `rebalance` array
// along with the drag, each entry must be persisted and every id must
// pass the defence-in-depth ownership check (fail closed on foreign id).
const UUID_3 = "33333333-3333-4333-a333-333333333333";
const UUID_4 = "44444444-4444-4444-b444-444444444444";

describe("POST /api/todos/reorder — rebalance payload (M5)", () => {
  beforeEach(() => {
    // Re-seed a full column so a rebalance makes semantic sense.
    db.reset();
    const iso = new Date().toISOString();
    db.rows.push(
      { id: UUID_1, user_id: "u1", title: "a", status: "todo",  priority: "normal", source_tool: "manual", sort_order: 1024, created_at: iso, updated_at: iso },
      { id: UUID_2, user_id: "u1", title: "b", status: "todo",  priority: "normal", source_tool: "manual", sort_order: 1025, created_at: iso, updated_at: iso },
      { id: UUID_3, user_id: "u1", title: "c", status: "todo",  priority: "normal", source_tool: "manual", sort_order: 1026, created_at: iso, updated_at: iso },
    );
  });

  it("persists rebalanced sort_orders for the whole column", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(
        jsonReq({
          id: UUID_1,
          status: "todo",
          sort_order: 1024,
          rebalance: [
            { id: UUID_1, sort_order: 1024 },
            { id: UUID_2, sort_order: 2048 },
            { id: UUID_3, sort_order: 3072 },
          ],
        }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.sort_order).toBe(1024);
      // All three rows must reflect their rebalanced values.
      expect(db.rows.find((r) => r.id === UUID_1)?.sort_order).toBe(1024);
      expect(db.rows.find((r) => r.id === UUID_2)?.sort_order).toBe(2048);
      expect(db.rows.find((r) => r.id === UUID_3)?.sort_order).toBe(3072);
    });
  });

  it("rejects with 404 when a rebalance id belongs to another user (fail closed)", async () => {
    // Seed a foreign-user row in the rebalance array.
    const iso = new Date().toISOString();
    db.rows.push({
      id: UUID_4, user_id: "u2", title: "other-user's todo",
      status: "todo", priority: "normal", source_tool: "manual",
      sort_order: 9999, created_at: iso, updated_at: iso,
    });
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(
        jsonReq({
          id: UUID_1,
          status: "todo",
          sort_order: 1024,
          rebalance: [
            { id: UUID_1, sort_order: 1024 },
            { id: UUID_4, sort_order: 2048 }, // foreign — must abort everything
            { id: UUID_2, sort_order: 3072 },
          ],
        }),
      );
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
      expect(body.error.message).toBe("todo not found");
      // Nothing should have been persisted — own rows and foreign row
      // must all retain their seeded values.
      expect(db.rows.find((r) => r.id === UUID_1)?.sort_order).toBe(1024);
      expect(db.rows.find((r) => r.id === UUID_2)?.sort_order).toBe(1025);
      expect(db.rows.find((r) => r.id === UUID_4)?.sort_order).toBe(9999);
    });
  });

  it("rejects with 404 when a rebalance id is unknown (fail closed)", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(
        jsonReq({
          id: UUID_1,
          status: "todo",
          sort_order: 1024,
          rebalance: [
            { id: UUID_1, sort_order: 1024 },
            { id: UUID_4, sort_order: 2048 }, // unknown id
          ],
        }),
      );
      expect(res.status).toBe(404);
      // Active row must not have been patched.
      expect(db.rows.find((r) => r.id === UUID_1)?.sort_order).toBe(1024);
    });
  });

  it("400 on malformed rebalance entry (missing sort_order)", async () => {
    await withFakeCookie("TEST_SESSION", async () => {
      const res = await POST(
        jsonReq({
          id: UUID_1,
          status: "todo",
          sort_order: 1024,
          rebalance: [{ id: UUID_1 }],
        }),
      );
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
