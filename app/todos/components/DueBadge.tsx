import { dueBadgeFor, type DueBadgeColor } from "@/lib/due-badge";

const CLASS: Record<DueBadgeColor, string> = {
  none: "",
  red: "bg-red-100 text-red-800",
  orange: "bg-orange-100 text-orange-800",
  grey: "bg-gray-100 text-gray-700",
};

export function DueBadge({ dueDate, now }: { dueDate: string | null | undefined; now?: Date }) {
  const color = dueBadgeFor(dueDate ?? null, now);
  if (color === "none" || !dueDate) return null;
  return (
    <span className={`text-xs rounded px-2 py-0.5 ${CLASS[color]}`}>
      {dueDate}
    </span>
  );
}
