import { NextResponse } from "next/server";
import { bkend } from "@/lib/bkend";
import { ReorderSchema, type Todo } from "@/lib/types/todo";
import { mapUpstreamError } from "@/app/api/_lib/upstream-error";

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

    // M5: If a rebalance payload is present (spec §3 "gap < 1 →
    // rebalance the entire column to 1024, 2048, … in a single
    // transaction"), validate ownership of EVERY id before persisting
    // any of them. Fail closed: if a single id belongs to another user
    // or is unknown, return 404 without partial application.
    if (parsed.data.rebalance && parsed.data.rebalance.length > 0) {
      for (const entry of parsed.data.rebalance) {
        const row = existing.find((r: Todo) => r.id === entry.id);
        if (!row || row.user_id !== user.user_id) {
          return NextResponse.json(
            { error: { code: "NOT_FOUND", message: "todo not found" } },
            { status: 404 },
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = {
      status: parsed.data.status,
      sort_order: parsed.data.sort_order,
      updated_at: nowIso,
    };
    if (parsed.data.status === "done" && current.status !== "done") {
      patch.completed_at = nowIso;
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

    // Apply rebalance updates sequentially (bkend has no batch PATCH).
    // Skip the active id since it was just persisted with its final
    // sort_order above. On partial failure mid-rebalance the column is
    // left inconsistent; SWR revalidation on next list will reconcile
    // and a subsequent drag will retrigger rebalance. Acceptable per
    // spec §3 "Rare."
    if (parsed.data.rebalance && parsed.data.rebalance.length > 0) {
      for (const entry of parsed.data.rebalance) {
        if (entry.id === parsed.data.id) continue;
        await bkend.patchTodo(entry.id, {
          sort_order: entry.sort_order,
          updated_at: nowIso,
        });
      }
    }

    return NextResponse.json({ data: updated });
  } catch (e) {
    return mapUpstreamError(e, "POST /api/todos/reorder");
  }
}
