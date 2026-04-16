"use client";

import type { SourceTool } from "@/lib/types/todo";

interface Chip {
  value: SourceTool | null;
  label: string;
}

const CHIPS: Chip[] = [
  { value: null, label: "전체" },
  { value: "hospital-blog", label: "📝 Blog" },
  { value: "shortform", label: "🎬 Shorts" },
  { value: "threads", label: "🧵 Threads" },
  { value: "manual", label: "✍️ 수동" },
];

interface Props {
  value: SourceTool | null;
  onChange: (v: SourceTool | null) => void;
}

export function ToolFilter({ value, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {CHIPS.map((c) => {
        const selected = value === c.value;
        return (
          <button
            key={c.label}
            type="button"
            onClick={() => onChange(c.value)}
            className={`rounded-full px-3 py-1 text-sm ${
              selected ? "bg-black text-white" : "bg-gray-100"
            }`}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
