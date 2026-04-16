"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Column } from "./Column";
import { ToolFilter } from "./ToolFilter";
import { TodoEditor } from "./TodoEditor";
import { OfflineBanner } from "./OfflineBanner";
import { fetcher } from "@/lib/swr-fetcher";
import { authChannel } from "@/lib/auth-channel";
import { sortOrderBetween, rebalanceColumn } from "@/lib/sort-order";
import { buildSourceUrl } from "@/lib/source-url";
import { SourceToolSchema, type Todo, type TodoStatus, type SourceTool } from "@/lib/types/todo";

const STATUSES: TodoStatus[] = ["todo", "doing", "done"];

export function Board() {
  const router = useRouter();
  const params = useSearchParams();
  // Validate ?source= via zod before trusting it — an invalid value (e.g.
  // /todos?source=garbage) would otherwise filter the board to zero rows
  // silently. Falls back to null (show all) when absent or invalid.
  const rawSource = params.get("source");
  const parsedSource = rawSource ? SourceToolSchema.safeParse(rawSource) : null;
  const sourceParam: SourceTool | null = parsedSource?.success ? parsedSource.data : null;
  const [editor, setEditor] = useState<{ mode: "create" | "edit"; todo?: Todo } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data, error, mutate, isLoading } = useSWR<Todo[]>("/api/todos", fetcher);

  // Surface a transient toast; auto-clears after 3s.
  function showToast(msg: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Cross-tab logout: listen for "logout" messages
  useEffect(() => {
    const ch = authChannel();
    if (!ch) return;
    ch.onmessage = (e) => {
      if (e.data === "logout" && typeof window !== "undefined") {
        window.location.href = "/todos/login";
      }
    };
    return () => ch.close();
  }, []);

  const filtered = useMemo(() => {
    if (!data) return [];
    return sourceParam ? data.filter((t) => t.source_tool === sourceParam) : data;
  }, [data, sourceParam]);

  const grouped = useMemo(() => {
    const m: Record<TodoStatus, Todo[]> = { todo: [], doing: [], done: [] };
    for (const t of filtered) m[t.status].push(t);
    // M6 — spec §6: stable secondary sort (sort_order, created_at) so two
    // cards with the same sort_order have a deterministic order during
    // transient states (e.g., mid-rebalance).
    for (const s of STATUSES)
      m[s].sort(
        (a, b) =>
          a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
      );
    return m;
  }, [filtered]);

  function setSource(v: SourceTool | null) {
    // Spec §4: filter chip changes shouldn't pollute history — use replace.
    // URL-building logic lives in lib/source-url.ts so it's unit-testable
    // without mocking next/navigation (M10).
    router.replace(buildSourceUrl("/todos", params, v));
  }

  async function handleCheck(todo: Todo) {
    const newStatus: TodoStatus = todo.status === "done" ? "todo" : "done";
    const optimistic = (data ?? []).map((t) => (t.id === todo.id ? { ...t, status: newStatus } : t));
    try {
      await mutate(
        async () => {
          const res = await fetch(`/api/todos/${todo.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: newStatus }),
          });
          // Spec §5: on 4xx/5xx, throw so SWR rolls back the optimistic update.
          if (!res.ok) throw new Error(`PATCH failed: ${res.status}`);
          return undefined;
        },
        { optimisticData: optimistic, revalidate: false, rollbackOnError: true },
      );
    } catch {
      showToast("잠시 후 다시 시도해 주세요.");
    }
  }

  async function handleDragEnd(e: DragEndEvent) {
    if (!data) return;
    const activeId = String(e.active.id);
    const overId = e.over ? String(e.over.id) : undefined;
    if (!overId || activeId === overId) return;

    const active = data.find((t) => t.id === activeId);
    if (!active) return;

    // Resolve target column status.
    // - Column droppable id is `col-<status>` (from Column.tsx).
    // - Card droppable id is the todo id itself.
    let targetStatus: TodoStatus;
    let overTodo: Todo | undefined;
    if (overId.startsWith("col-")) {
      targetStatus = overId.slice(4) as TodoStatus;
      overTodo = undefined;
    } else {
      overTodo = data.find((t) => t.id === overId);
      targetStatus = overTodo?.status ?? active.status;
    }

    // Build sorted target column, excluding the active card. Match the
    // `grouped` comparator (M6): (sort_order, created_at) for stability.
    const targetCol = data
      .filter((t) => t.status === targetStatus && t.id !== activeId)
      .sort(
        (a, b) =>
          a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
      );

    // Compute new sort_order and the insert index of the active card.
    let lower: number | undefined;
    let upper: number | undefined;
    let insertIdx: number;
    if (overTodo && overTodo.status === targetStatus) {
      insertIdx = targetCol.findIndex((t) => t.id === overTodo!.id);
      lower = targetCol[insertIdx - 1]?.sort_order;
      upper = targetCol[insertIdx]?.sort_order;
    } else {
      // Dropped on empty area of a column — append to bottom.
      insertIdx = targetCol.length;
      lower = targetCol[targetCol.length - 1]?.sort_order;
    }
    const { value: newOrder, rebalance } = sortOrderBetween(lower, upper);

    // M5 — spec §3: "If gap < 1, rebalance the entire column to
    // 1024, 2048, … in a single transaction." When sortOrderBetween
    // flags `rebalance: true` the midpoint collides with a neighbor;
    // we renumber the whole column and send the full set to the server.
    let payloadOrder = newOrder;
    let rebalancePayload: { id: string; sort_order: number }[] | undefined;
    let rebalancedById: Map<string, number> | undefined;
    if (rebalance) {
      // Insert the active card at `insertIdx` within the target column
      // to compute the column's final order AFTER the drag.
      const finalIds = [
        ...targetCol.slice(0, insertIdx).map((t) => t.id),
        activeId,
        ...targetCol.slice(insertIdx).map((t) => t.id),
      ];
      rebalancePayload = rebalanceColumn(finalIds);
      rebalancedById = new Map(rebalancePayload.map((e) => [e.id, e.sort_order]));
      const activeEntry = rebalancedById.get(activeId);
      // activeEntry is guaranteed present (we just built the map from
      // finalIds which includes activeId). Guard for type-narrowing.
      if (activeEntry === undefined) return;
      payloadOrder = activeEntry;
    }

    // Optimistic: apply rebalanced sort_orders to the entire target
    // column so the UI doesn't jitter while the POST is in flight.
    const optimistic = data.map((t) => {
      if (t.id === activeId) {
        return { ...t, status: targetStatus, sort_order: payloadOrder };
      }
      if (rebalancedById && rebalancedById.has(t.id)) {
        return { ...t, sort_order: rebalancedById.get(t.id)! };
      }
      return t;
    });
    try {
      await mutate(
        async () => {
          const res = await fetch("/api/todos/reorder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: activeId,
              status: targetStatus,
              sort_order: payloadOrder,
              ...(rebalancePayload ? { rebalance: rebalancePayload } : {}),
            }),
          });
          // Spec §5: drag fail (4xx/5xx) → throw so SWR snaps the card back.
          if (!res.ok) throw new Error(`reorder failed: ${res.status}`);
          return undefined;
        },
        { optimisticData: optimistic, revalidate: false, rollbackOnError: true },
      );
    } catch {
      showToast("잠시 후 다시 시도해 주세요.");
    }
  }

  return (
    <div className="space-y-3">
      <OfflineBanner />
      <div className="flex items-center justify-between gap-3">
        <ToolFilter value={sourceParam} onChange={setSource} />
        <button
          onClick={() => setEditor({ mode: "create" })}
          className="rounded bg-black px-3 py-1 text-sm text-white"
        >
          + 새 할일
        </button>
      </div>
      {error && (
        <div className="flex items-center justify-between rounded bg-red-50 p-2 text-sm text-red-700">
          <span>로드 실패</span>
          <button onClick={() => mutate()} className="underline">
            다시 시도
          </button>
        </div>
      )}
      {isLoading && (
        <div className="flex gap-3 overflow-x-auto">
          {STATUSES.map((s) => (
            <div key={s} className="min-h-64 flex-1 min-w-64 animate-pulse rounded bg-gray-100" />
          ))}
        </div>
      )}
      {data && filtered.length === 0 && (
        <div className="rounded border border-dashed border-gray-300 p-6 text-center text-sm text-gray-600">
          할일 없음. + 새 할일로 시작하세요.
        </div>
      )}
      {data && filtered.length > 0 && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto">
            {STATUSES.map((s) => (
              <Column
                key={s}
                status={s}
                todos={grouped[s]}
                onCheck={handleCheck}
                onClick={(t) => setEditor({ mode: "edit", todo: t })}
              />
            ))}
          </div>
        </DndContext>
      )}
      {editor && (
        <TodoEditor
          mode={editor.mode}
          todo={editor.todo}
          onClose={() => setEditor(null)}
          onSaved={() => mutate()}
        />
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 rounded bg-gray-900 px-4 py-2 text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
