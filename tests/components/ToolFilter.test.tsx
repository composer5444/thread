import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToolFilter } from "@/app/todos/components/ToolFilter";

describe("ToolFilter", () => {
  it("renders all 5 chips including 전체", () => {
    render(<ToolFilter value={null} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: /전체/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Blog/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Shorts/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Threads/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /수동/ })).toBeInTheDocument();
  });

  it("marks selected chip with bg-black when value matches", () => {
    render(<ToolFilter value="hospital-blog" onChange={() => {}} />);
    const blog = screen.getByRole("button", { name: /Blog/ });
    expect(blog.className).toMatch(/bg-black/);
    const all = screen.getByRole("button", { name: /전체/ });
    expect(all.className).not.toMatch(/bg-black/);
  });

  it("calls onChange with null when 전체 clicked", () => {
    const onChange = vi.fn();
    render(<ToolFilter value="hospital-blog" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /전체/ }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("calls onChange with source tool when chip clicked", () => {
    const onChange = vi.fn();
    render(<ToolFilter value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Shorts/ }));
    expect(onChange).toHaveBeenCalledWith("shortform");
  });
});
