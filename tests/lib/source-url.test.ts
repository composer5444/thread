import { describe, it, expect } from "vitest";
import { buildSourceUrl } from "@/lib/source-url";

describe("buildSourceUrl", () => {
  it("adds ?source= when none present", () => {
    const current = new URLSearchParams("");
    expect(buildSourceUrl("/todos", current, "hospital-blog")).toBe(
      "/todos?source=hospital-blog",
    );
  });

  it("replaces existing source rather than appending", () => {
    const current = new URLSearchParams("source=manual");
    expect(buildSourceUrl("/todos", current, "shortform")).toBe(
      "/todos?source=shortform",
    );
  });

  it("removes source param when next is null", () => {
    const current = new URLSearchParams("source=hospital-blog");
    // No query string left → bare basePath (no trailing '?')
    expect(buildSourceUrl("/todos", current, null)).toBe("/todos");
  });

  it("preserves other params when setting source", () => {
    const current = new URLSearchParams("foo=bar&source=manual");
    const out = buildSourceUrl("/todos", current, "threads");
    // URLSearchParams preserves insertion order for kept keys; `set` on an
    // existing key replaces in-place — so foo stays first, source second.
    expect(out).toBe("/todos?foo=bar&source=threads");
  });

  it("preserves other params when removing source", () => {
    const current = new URLSearchParams("foo=bar&source=manual");
    expect(buildSourceUrl("/todos", current, null)).toBe("/todos?foo=bar");
  });
});
