import { NextResponse } from "next/server";
import { bkend, BkendError } from "@/lib/bkend";
import { TodoCreateSchema, SourceToolSchema, type Todo } from "@/lib/types/todo";
import { nextSortOrder } from "@/lib/sort-order";

// Map a BkendError to a NextResponse per spec §4:
//   - 5xx / timeout upstream  → 502 UPSTREAM_ERROR
//   - 4xx upstream (unexpected from our own trusted backend) → 500
//     UPSTREAM_ERROR (preserves provenance info; does NOT leak upstream
//     status to avoid confusing clients with foreign HTTP semantics)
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
    if (e instanceof BkendError) return mapBkendError(e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: (e as Error).message } },
      { status: 500 },
    );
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
    if (e instanceof BkendError) return mapBkendError(e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: (e as Error).message } },
      { status: 500 },
    );
  }
}
