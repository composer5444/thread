import { describe, it, expect } from "vitest";
import { dueBadgeFor } from "@/lib/due-badge";

const TODAY = new Date("2026-04-16T12:00:00Z");

describe("dueBadgeFor", () => {
  it("returns 'none' for null", () => {
    expect(dueBadgeFor(null, TODAY)).toBe("none");
  });
  it("returns 'red' for past", () => {
    expect(dueBadgeFor("2026-04-15", TODAY)).toBe("red");
  });
  it("returns 'orange' for today", () => {
    expect(dueBadgeFor("2026-04-16", TODAY)).toBe("orange");
  });
  it("returns 'grey' for within 7 days", () => {
    expect(dueBadgeFor("2026-04-22", TODAY)).toBe("grey"); // +6d
    expect(dueBadgeFor("2026-04-23", TODAY)).toBe("grey"); // +7d
  });
  it("returns 'none' for > 7 days", () => {
    expect(dueBadgeFor("2026-04-24", TODAY)).toBe("none");
  });
});
