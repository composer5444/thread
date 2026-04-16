import type { SourceTool } from "@/lib/types/todo";

const MAP: Record<SourceTool, string> = {
  "manual": "✍️",
  "hospital-blog": "📝",
  "shortform": "🎬",
  "threads": "🧵",
};

export function ToolIcon({ source }: { source: SourceTool }) {
  return (
    <span aria-label={source} title={source}>
      {MAP[source]}
    </span>
  );
}
