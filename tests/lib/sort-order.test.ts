import { describe, it, expect } from "vitest";
import {
  nextSortOrder,
  sortOrderBetween,
  rebalanceColumn,
  REBALANCE_GAP_THRESHOLD,
  SORT_STEP,
} from "@/lib/sort-order";

describe("nextSortOrder", () => {
  it("returns 1024 when column is empty", () => {
    expect(nextSortOrder([])).toBe(1024);
  });
  it("returns max + 1024 otherwise", () => {
    expect(nextSortOrder([1024, 2048, 3072])).toBe(4096);
  });
  it("ignores order of input", () => {
    expect(nextSortOrder([3072, 1024, 2048])).toBe(4096);
  });
});

describe("sortOrderBetween", () => {
  it("midpoint between two values", () => {
    expect(sortOrderBetween(1024, 2048)).toEqual({ value: 1536, rebalance: false });
  });
  it("dropped at top (no upper)", () => {
    expect(sortOrderBetween(undefined, 1024)).toEqual({ value: 512, rebalance: false });
  });
  it("dropped at bottom (no lower)", () => {
    expect(sortOrderBetween(1024, undefined)).toEqual({ value: 2048, rebalance: false });
  });
  it("requests rebalance when gap < threshold", () => {
    const result = sortOrderBetween(100, 100 + REBALANCE_GAP_THRESHOLD - 1);
    expect(result.rebalance).toBe(true);
  });
  // D2 — the threshold is tied to the integer midpoint representation:
  // a gap of 1 collapses to lower (collision); a gap of 2 safely yields
  // lower+1. These tests pin the boundary so the constant can't silently
  // drift (e.g., to 1 per the literal spec text) without a test failure.
  it("rebalances when gap = 1 (integer midpoint collision)", () => {
    const result = sortOrderBetween(1024, 1025);
    expect(result.rebalance).toBe(true);
  });
  it("does NOT rebalance when gap = 2", () => {
    const result = sortOrderBetween(1024, 1026);
    expect(result.rebalance).toBe(false);
    expect(result.value).toBe(1025);
  });
});

// D2 — freeze the constant: bumping/tightening it requires an explicit
// test update, which is the signal to revisit the integer-midpoint
// reasoning in lib/sort-order.ts.
describe("REBALANCE_GAP_THRESHOLD", () => {
  it("equals 2 (see lib/sort-order.ts comment)", () => {
    expect(REBALANCE_GAP_THRESHOLD).toBe(2);
  });
});

describe("rebalanceColumn", () => {
  it("renumbers ids to 1024, 2048, 3072, …", () => {
    const ids = ["a", "b", "c"];
    expect(rebalanceColumn(ids)).toEqual([
      { id: "a", sort_order: SORT_STEP },
      { id: "b", sort_order: SORT_STEP * 2 },
      { id: "c", sort_order: SORT_STEP * 3 },
    ]);
  });
  it("returns empty array for empty input", () => {
    expect(rebalanceColumn([])).toEqual([]);
  });
});
