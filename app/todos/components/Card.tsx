"use client";

import { ToolIcon } from "./ToolIcon";
import { DueBadge } from "./DueBadge";
import type { Todo } from "@/lib/types/todo";

interface Props {
  todo: Todo;
  onCheck: (todo: Todo) => void;
  onClick: (todo: Todo) => void;
}

// Standard React 19 client component — no cross-validation needed (standard usage of
// onClick/onChange + event.stopPropagation to prevent bubble-up to the card container).
export function Card({ todo, onCheck, onClick }: Props) {
  const done = todo.status === "done";
  return (
    <div
      onClick={() => onClick(todo)}
      className={`cursor-pointer space-y-1 rounded border bg-white p-2 shadow-sm ${
        done ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={done}
          aria-label={`${todo.title} 완료 토글`}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onCheck(todo)}
        />
        <ToolIcon source={todo.source_tool} />
        <span className={`flex-1 text-sm ${done ? "line-through" : ""}`}>{todo.title}</span>
      </div>
      <div className="flex items-center gap-2">
        <DueBadge dueDate={todo.due_date} />
        {todo.artifact_url && (
          <a
            href={todo.artifact_url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-blue-600 underline"
          >
            원본 열기
          </a>
        )}
        {todo.priority === "high" && <span className="text-xs text-red-700">⬆ 높음</span>}
        {todo.priority === "low" && <span className="text-xs text-gray-500">⬇ 낮음</span>}
      </div>
    </div>
  );
}
