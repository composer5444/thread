import { NextResponse } from "next/server";
import { bkend } from "@/lib/bkend";
import { TodoPatchSchema, type Todo } from "@/lib/types/todo";

type Ctx = { params: Promise<{ id: string }> };

async function requireUser(): Promise<{ user_id: string; email: string } | null> {
  return await bkend.me();
}

export async function PATCH(req: Request, ctx: Ctx): Promise<Response> {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 });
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
    if (!current) return NextResponse.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
    const patch: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
    if (parsed.data.status !== undefined) {
      if (parsed.data.status === "done" && current.status !== "done") {
        patch.completed_at = new Date().toISOString();
      } else if (parsed.data.status !== "done" && current.status === "done") {
        patch.completed_at = null;
      }
    }
    const updated = await bkend.patchTodo(id, patch);
    if (!updated) return NextResponse.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
    return NextResponse.json({ data: updated });
  } catch (e) {
    return NextResponse.json(
      { error: { code: "UPSTREAM_ERROR", message: (e as Error).message } },
      { status: 502 },
    );
  }
}

export async function DELETE(_req: Request, ctx: Ctx): Promise<Response> {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 });
  const { id } = await ctx.params;
  try {
    await bkend.deleteTodo(id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return NextResponse.json(
      { error: { code: "UPSTREAM_ERROR", message: (e as Error).message } },
      { status: 502 },
    );
  }
}
