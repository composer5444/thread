"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card } from "./Card";
import type { Todo } from "@/lib/types/todo";

interface Props {
  todo: Todo;
  onCheck: (todo: Todo) => void;
  onClick: (todo: Todo) => void;
}

export function SortableCard({ todo, onCheck, onClick }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      {...attributes}
      {...listeners}
    >
      <Card todo={todo} onCheck={onCheck} onClick={onClick} />
    </div>
  );
}
