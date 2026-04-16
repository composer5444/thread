import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Card } from "@/app/todos/components/Card";
import type { Todo } from "@/lib/types/todo";

const baseTodo: Todo = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: "u1",
  title: "라식 검토",
  status: "todo",
  priority: "normal",
  source_tool: "hospital-blog",
  sort_order: 1024,
  created_at: "",
  updated_at: "",
};

describe("Card", () => {
  it("renders title and tool icon", () => {
    render(<Card todo={baseTodo} onCheck={() => {}} onClick={() => {}} />);
    expect(screen.getByText("라식 검토")).toBeInTheDocument();
    expect(screen.getByLabelText("hospital-blog")).toBeInTheDocument();
  });

  it("calls onCheck with todo when checkbox toggled", () => {
    const onCheck = vi.fn();
    render(<Card todo={baseTodo} onCheck={onCheck} onClick={() => {}} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onCheck).toHaveBeenCalledWith(baseTodo);
  });

  it("does NOT call onClick when checkbox clicked (stopPropagation)", () => {
    const onClick = vi.fn();
    const onCheck = vi.fn();
    render(<Card todo={baseTodo} onCheck={onCheck} onClick={onClick} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onCheck).toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("calls onClick with todo when card body clicked", () => {
    const onClick = vi.fn();
    render(<Card todo={baseTodo} onCheck={() => {}} onClick={onClick} />);
    fireEvent.click(screen.getByText("라식 검토"));
    expect(onClick).toHaveBeenCalledWith(baseTodo);
  });

  it("shows 원본 열기 link when artifact_url is set and stops propagation", () => {
    const onClick = vi.fn();
    const todo: Todo = { ...baseTodo, artifact_url: "https://example.com" };
    render(<Card todo={todo} onCheck={() => {}} onClick={onClick} />);
    const link = screen.getByRole("link", { name: /원본/ }) as HTMLAnchorElement;
    expect(link.href).toBe("https://example.com/");
    fireEvent.click(link);
    // Anchor click should NOT bubble up to the card click handler
    expect(onClick).not.toHaveBeenCalled();
  });

  it("checked state reflects status=done with line-through title", () => {
    const todo: Todo = { ...baseTodo, status: "done" };
    render(<Card todo={todo} onCheck={() => {}} onClick={() => {}} />);
    const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    const title = screen.getByText("라식 검토");
    expect(title.className).toMatch(/line-through/);
  });

  it("shows priority markers only for high/low, not normal", () => {
    const { rerender } = render(<Card todo={baseTodo} onCheck={() => {}} onClick={() => {}} />);
    expect(screen.queryByText(/높음/)).toBeNull();
    expect(screen.queryByText(/낮음/)).toBeNull();

    rerender(<Card todo={{ ...baseTodo, priority: "high" }} onCheck={() => {}} onClick={() => {}} />);
    expect(screen.getByText(/높음/)).toBeInTheDocument();

    rerender(<Card todo={{ ...baseTodo, priority: "low" }} onCheck={() => {}} onClick={() => {}} />);
    expect(screen.getByText(/낮음/)).toBeInTheDocument();
  });
});
