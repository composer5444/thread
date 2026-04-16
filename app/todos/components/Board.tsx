"use client";

import { useEffect, useMemo, useState } from "react";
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
import { sortOrderBetween } from "@/lib/sort-order";
import type { Todo, TodoStatus, SourceTool } from "@/lib/types/todo";

const STATUSES: TodoStatus[] = ["todo", "doing", "done"];

export function Board() {
  const router = useRouter();
  const params = useSearchParams();
  const sourceParam = (params.get("source") as SourceTool | null) ?? null;
  const [editor, setEditor] = useState<{ mode: "create" | "edit"; todo?: Todo } | null>(null);

  const { data, error, mutate, isLoading } = useSWR<Todo[]>("/api/todos", fetcher);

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
    for (const s of STATUSES) m[s].sort((a, b) => a.sort_order - b.sort_order);
    return m;
  }, [filtered]);

  function setSource(v: SourceTool | null) {
    const next = new URLSearchParams(params.toString());
    if (v) next.set("source", v);
    else next.delete("source");
    router.push(`/todos?${next.toString()}`);
  }

  async function handleCheck(todo: Todo) {
    const newStatus: TodoStatus = todo.status === "done" ? "todo" : "done";
    const optimistic = (data ?? []).map((t) => (t.id === todo.id ? { ...t, status: newStatus } : t));
    await mutate(
      async () => {
        await fetch(`/api/todos/${todo.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        return undefined;
      },
      { optimisticData: optimistic, revalidate: true },
    );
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

    // Build sorted target column, excluding the active card.
    const targetCol = data
      .filter((t) => t.status === targetStatus && t.id !== activeId)
      .sort((a, b) => a.sort_order - b.sort_order);

    // Compute new sort_order.
    let lower: number | undefined;
    let upper: number | undefined;
    if (overTodo && overTodo.status === targetStatus) {
      const idx = targetCol.findIndex((t) => t.id === overTodo!.id);
      lower = targetCol[idx - 1]?.sort_order;
      upper = targetCol[idx]?.sort_order;
    } else {
      // Dropped on empty area of a column — append to bottom.
      lower = targetCol[targetCol.length - 1]?.sort_order;
    }
    const { value: newOrder } = sortOrderBetween(lower, upper);

    const optimistic = data.map((t) =>
      t.id === activeId ? { ...t, status: targetStatus, sort_order: newOrder } : t,
    );
    await mutate(
      async () => {
        await fetch("/api/todos/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: activeId, status: targetStatus, sort_order: newOrder }),
        });
        return undefined;
      },
      { optimisticData: optimistic, revalidate: true },
    );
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
        <div className="flex gap-3">
          {STATUSES.map((s) => (
            <div key={s} className="min-h-64 flex-1 min-w-64 animate-pulse rounded bg-gray-100" />
          ))}
        </div>
      )}
      {data && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex gap-3">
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
    </div>
  );
}
