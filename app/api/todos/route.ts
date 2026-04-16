import { NextResponse } from "next/server";
import { bkend } from "@/lib/bkend";
import { TodoCreateSchema, SourceToolSchema, type Todo } from "@/lib/types/todo";
import { nextSortOrder } from "@/lib/sort-order";
import { mapUpstreamError } from "@/app/api/_lib/upstream-error";

export async function GET(req: Request): Promise<Response> {
  const user = await bkend.me();
  if (!user)
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  const url = new URL(req.url);
  const rawSource = url.searchParams.get("source");
  let sourceFilter: string | undefined;
  if (rawSource !== null && rawSource !== "") {
    const parsed = SourceToolSchema.safeParse(rawSource);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "invalid source",
            field: "source",
          },
        },
        { status: 400 },
      );
    }
    sourceFilter = parsed.data;
  }
  try {
    const rows = await bkend.listTodos(sourceFilter ? { source_tool: sourceFilter } : undefined);
    return NextResponse.json({ data: rows });
  } catch (e) {
    return mapUpstreamError(e, "GET /api/todos");
  }
}

export async function POST(req: Request): Promise<Response> {
  const user = await bkend.me();
  if (!user)
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  const json = await req.json().catch(() => ({}));
  const parsed = TodoCreateSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: first.message, field: first.path.join(".") } },
      { status: 400 },
    );
  }
  try {
    const existing = await bkend.listTodos();
    const targetStatus = parsed.data.status ?? "todo";
    const sortOrder = nextSortOrder(
      existing.filter((r: Todo) => r.status === targetStatus).map((r: Todo) => r.sort_order),
    );
    const nowIso = new Date().toISOString();
    const created = await bkend.createTodo({
      ...parsed.data,
      user_id: user.user_id,
      status: targetStatus,
      priority: parsed.data.priority ?? "normal",
      source_tool: parsed.data.source_tool ?? "manual",
      sort_order: sortOrder,
      created_at: nowIso,
      updated_at: nowIso,
    });
    return NextResponse.json({ data: created });
  } catch (e) {
    return mapUpstreamError(e, "POST /api/todos");
  }
}
