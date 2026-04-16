import { NextResponse } from "next/server";
import { bkend, BkendError } from "@/lib/bkend";
import { TodoPatchSchema, type Todo } from "@/lib/types/todo";

type Ctx = { params: Promise<{ id: string }> };

async function requireUser(): Promise<{ user_id: string; email: string } | null> {
  return await bkend.me();
}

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

export async function PATCH(req: Request, ctx: Ctx): Promise<Response> {
  const user = await requireUser();
  if (!user)
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  const { id } = await ctx.params;
  const json = await req.json().catch(() => ({}));
  const parsed = TodoPatchSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: first.message, field: first.path.join(".") } },
      { status: 400 },
    );
  }
  try {
    const existing = await bkend.listTodos();
    const current = existing.find((r: Todo) => r.id === id);
    // Defence-in-depth (spec §6 Security): verify ownership even though
    // single-user. Missing id or foreign-user id → 404 (spec §4 "no info
    // leak: id absent or belongs to another user → 404 NOT_FOUND").
    if (!current || current.user_id !== user.user_id) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "todo not found" } },
        { status: 404 },
      );
    }
    const patch: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
    if (parsed.data.status !== undefined) {
      if (parsed.data.status === "done" && current.status !== "done") {
        patch.completed_at = new Date().toISOString();
      } else if (parsed.data.status !== "done" && current.status === "done") {
        patch.completed_at = null;
      }
    }
    const updated = await bkend.patchTodo(id, patch);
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

export async function DELETE(_req: Request, ctx: Ctx): Promise<Response> {
  const user = await requireUser();
  if (!user)
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  const { id } = await ctx.params;
  try {
    // Spec §4: DELETE is idempotent (already-deleted → 204) and no info
    // leak (foreign-user id → 404 for PATCH, but for DELETE idempotency
    // + no-leak both mean return 204 without performing the delete).
    const existing = await bkend.listTodos();
    const current = existing.find((r: Todo) => r.id === id);
    if (!current || current.user_id !== user.user_id) {
      return new NextResponse(null, { status: 204 });
    }
    await bkend.deleteTodo(id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    if (e instanceof BkendError) return mapBkendError(e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: (e as Error).message } },
      { status: 500 },
    );
  }
}
