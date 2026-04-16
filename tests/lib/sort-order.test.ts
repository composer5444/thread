import { describe, it, expect } from "vitest";
import { nextSortOrder, sortOrderBetween, REBALANCE_GAP_THRESHOLD } from "@/lib/sort-order";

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
});
