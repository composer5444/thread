import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { DueBadge } from "@/app/todos/components/DueBadge";

const TODAY = new Date("2026-04-16T12:00:00Z");

describe("DueBadge", () => {
  it("renders nothing when no due date (null)", () => {
    const { container } = render(<DueBadge dueDate={null} now={TODAY} />);
    expect(container.firstChild).toBeNull();
  });
  it("renders nothing when no due date (undefined)", () => {
    const { container } = render(<DueBadge dueDate={undefined} now={TODAY} />);
    expect(container.firstChild).toBeNull();
  });
  it("renders red for past date", () => {
    const { getByText } = render(<DueBadge dueDate="2026-04-15" now={TODAY} />);
    const span = getByText(/2026-04-15/);
    expect(span.className).toMatch(/bg-red/);
  });
  it("renders orange for today", () => {
    const { getByText } = render(<DueBadge dueDate="2026-04-16" now={TODAY} />);
    const span = getByText(/2026-04-16/);
    expect(span.className).toMatch(/bg-orange/);
  });
  it("renders grey for within 7 days", () => {
    const { getByText } = render(<DueBadge dueDate="2026-04-22" now={TODAY} />);
    expect(getByText(/2026-04-22/).className).toMatch(/bg-gray/);
  });
  it("renders nothing when > 7 days out", () => {
    const { container } = render(<DueBadge dueDate="2026-04-25" now={TODAY} />);
    expect(container.firstChild).toBeNull();
  });
});
