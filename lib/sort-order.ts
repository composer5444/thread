export const SORT_STEP = 1024;
export const REBALANCE_GAP_THRESHOLD = 2;

export function nextSortOrder(existing: number[]): number {
  if (existing.length === 0) return SORT_STEP;
  return Math.max(...existing) + SORT_STEP;
}

export function sortOrderBetween(
  lower: number | undefined,
  upper: number | undefined
): { value: number; rebalance: boolean } {
  if (lower === undefined && upper === undefined) {
    return { value: SORT_STEP, rebalance: false };
  }
  if (lower === undefined) {
    return { value: Math.floor(upper! / 2), rebalance: false };
  }
  if (upper === undefined) {
    return { value: lower + SORT_STEP, rebalance: false };
  }
  const gap = upper - lower;
  if (gap < REBALANCE_GAP_THRESHOLD) {
    return { value: Math.floor((lower + upper) / 2), rebalance: true };
  }
  return { value: Math.floor((lower + upper) / 2), rebalance: false };
}

export function rebalanceColumn(ids: string[]): { id: string; sort_order: number }[] {
  return ids.map((id, i) => ({ id, sort_order: (i + 1) * SORT_STEP }));
}
