import { http, HttpResponse } from "msw";
import type { TodoStatus, Priority, SourceTool } from "@/lib/types/todo";

// ---------------------------------------------------------------------------
// Row type — mirrors lib/types/todo Todo, but every field optional during
// create so handlers can fill defaults.
// ---------------------------------------------------------------------------

export interface Row {
  id: string;
  user_id: string;
  title: string;
  description?: string | null;
  status: TodoStatus;
  priority: Priority;
  source_tool: SourceTool;
  artifact_url?: string | null;
  due_date?: string | null;
  sort_order: number;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// In-memory DB
// ---------------------------------------------------------------------------

export const db: { rows: Row[]; reset: () => void } = {
  rows: [],
  reset() {
    this.rows = [];
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BASE = "https://api.bkend.test";

function requireApiKey(req: Request): HttpResponse | null {
  if (!req.headers.get("x-api-key")) {
    return HttpResponse.json({ error: "missing x-api-key" }, { status: 401 });
  }
  return null;
}

function nowIso(): string {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export const handlers = [
  // POST /v1/auth/email/signup — always 200 (magic-link request)
  http.post(`${BASE}/v1/auth/email/signup`, ({ request }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    return new HttpResponse(null, { status: 200 });
  }),

  // POST /v1/auth/email/callback — exchange magic token
  http.post(`${BASE}/v1/auth/email/callback`, async ({ request }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const body = (await request.json().catch(() => null)) as
      | { token?: string }
      | null;
    if (!body || body.token === "BAD") {
      return HttpResponse.json({ error: "bad token" }, { status: 400 });
    }
    return HttpResponse.json({
      accessToken: "TEST_SESSION",
      refreshToken: "TEST_REFRESH",
      tokenType: "Bearer",
      expiresIn: 3600,
      user: { id: "u1", email: "u@example.com" },
    });
  }),

  // GET /v1/auth/me — session probe
  http.get(`${BASE}/v1/auth/me`, ({ request }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const auth = request.headers.get("authorization");
    if (auth !== "Bearer TEST_SESSION") {
      return HttpResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({ id: "u1", email: "u@example.com" });
  }),

  // GET /v1/data/todos — list with optional filter[source_tool]
  http.get(`${BASE}/v1/data/todos`, ({ request }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const url = new URL(request.url);
    const source = url.searchParams.get("filter[source_tool]");
    const rows = source
      ? db.rows.filter((r) => r.source_tool === source)
      : db.rows;
    return HttpResponse.json({ data: rows });
  }),

  // POST /v1/data/todos — create
  http.post(`${BASE}/v1/data/todos`, async ({ request }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const body = (await request.json().catch(() => ({}))) as Partial<Row>;
    const iso = nowIso();
    const row: Row = {
      id: `id-${db.rows.length + 1}`,
      user_id: body.user_id ?? "u1",
      title: body.title ?? "",
      description: body.description ?? null,
      status: (body.status ?? "todo") as TodoStatus,
      priority: (body.priority ?? "normal") as Priority,
      source_tool: (body.source_tool ?? "manual") as SourceTool,
      artifact_url: body.artifact_url ?? null,
      due_date: body.due_date ?? null,
      sort_order: body.sort_order ?? 1024,
      completed_at: body.completed_at ?? null,
      created_at: iso,
      updated_at: iso,
    };
    db.rows.push(row);
    return HttpResponse.json({ data: row });
  }),

  // PATCH /v1/data/todos/:id — partial update
  http.patch(`${BASE}/v1/data/todos/:id`, async ({ request, params }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const id = String(params.id);
    const idx = db.rows.findIndex((r) => r.id === id);
    if (idx === -1) {
      return HttpResponse.json({ error: "not found" }, { status: 404 });
    }
    const patch = (await request.json().catch(() => ({}))) as Partial<Row>;
    const merged: Row = {
      ...db.rows[idx],
      ...patch,
      id: db.rows[idx].id,
      updated_at: nowIso(),
    };
    db.rows[idx] = merged;
    return HttpResponse.json({ data: merged });
  }),

  // DELETE /v1/data/todos/:id — idempotent delete
  http.delete(`${BASE}/v1/data/todos/:id`, ({ request, params }) => {
    const gate = requireApiKey(request);
    if (gate) return gate;
    const id = String(params.id);
    const idx = db.rows.findIndex((r) => r.id === id);
    if (idx !== -1) db.rows.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
