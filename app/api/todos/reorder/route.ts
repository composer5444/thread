import { NextResponse } from "next/server";
import { bkend, BkendError } from "@/lib/bkend";
import { ReorderSchema, type Todo } from "@/lib/types/todo";

// Map a BkendError to a NextResponse per spec §4. See app/api/todos/route.ts
// for the rationale on 4xx → 500 vs 5xx/timeout → 502.
function mapBkendError(e: BkendError): NextResponse {
  const is5xxOrTimeout =
    e.status === "timeout" ||
    e.status === "unknown" ||
    (typeof e.status === "number" && e.status >= 500);
  return NextResponse.json(
    { error: { code: "UPSTREAM_ERROR", message: e.message } },
    { status: is5xxOrTimeout ? 502 : 500 },
  );
}

export async function POST(req: Request): Promise<Response> {
  const user = await bkend.me();
  if (!user)
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  const json = await req.json().catch(() => ({}));
  const parsed = ReorderSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: first.message, field: first.path.join(".") } },
      { status: 400 },
    );
  }
  try {
    const existing = await bkend.listTodos();
    const current = existing.find((r: Todo) => r.id === parsed.data.id);
    // Defence-in-depth (spec §6): ownership check. Missing id or
    // foreign-user id → 404 (spec §4 "no info leak").
    if (!current || current.user_id !== user.user_id) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "todo not found" } },
        { status: 404 },
      );
    }
    const patch: Record<string, unknown> = {
      status: parsed.data.status,
      sort_order: parsed.data.sort_order,
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.status === "done" && current.status !== "done") {
      patch.completed_at = new Date().toISOString();
    } else if (parsed.data.status !== "done" && current.status === "done") {
      patch.completed_at = null;
    }
    const updated = await bkend.patchTodo(parsed.data.id, patch);
    if (!updated) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "todo not found" } },
        { status: 404 },
      );
    }
    return NextResponse.json({ data: updated });
  } catch (e) {
    if (e instanceof BkendError) return mapBkendError(e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: (e as Error).message } },
      { status: 500 },
    );
  }
}
