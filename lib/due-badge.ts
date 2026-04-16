export type DueBadgeColor = "red" | "orange" | "grey" | "none";

function startOfDayUTC(d: Date): Date {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

export function dueBadgeFor(due: string | null | undefined, now: Date = new Date()): DueBadgeColor {
  if (!due) return "none";
  const today = startOfDayUTC(now);
  const target = startOfDayUTC(new Date(`${due}T00:00:00Z`));
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return "red";
  if (diffDays === 0) return "orange";
  if (diffDays <= 7) return "grey";
  return "none";
}
