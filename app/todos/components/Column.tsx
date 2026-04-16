"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { SortableCard } from "./SortableCard";
import type { Todo, TodoStatus } from "@/lib/types/todo";

const TITLE: Record<TodoStatus, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};

interface Props {
  status: TodoStatus;
  todos: Todo[];
  onCheck: (t: Todo) => void;
  onClick: (t: Todo) => void;
}

export function Column({ status, todos, onCheck, onClick }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${status}` });
  return (
    <div
      ref={setNodeRef}
      className={`flex-1 min-w-64 rounded p-2 ${isOver ? "bg-blue-50" : "bg-gray-50"}`}
    >
      <h2 className="mb-2 text-sm font-semibold">
        {TITLE[status]} ({todos.length})
      </h2>
      <SortableContext items={todos.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="min-h-32 space-y-2">
          {todos.map((t) => (
            <SortableCard key={t.id} todo={t} onCheck={onCheck} onClick={onClick} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}
