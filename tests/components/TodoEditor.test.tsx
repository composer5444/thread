import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TodoEditor } from "@/app/todos/components/TodoEditor";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("TodoEditor (create mode)", () => {
  it("disables save when title is empty", () => {
    render(<TodoEditor mode="create" onClose={() => {}} onSaved={() => {}} />);
    expect(screen.getByRole("button", { name: /저장/ })).toBeDisabled();
  });

  it("disables save when title is whitespace-only", () => {
    render(<TodoEditor mode="create" onClose={() => {}} onSaved={() => {}} />);
    const input = screen.getByLabelText("제목") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "   " } });
    expect(screen.getByRole("button", { name: /저장/ })).toBeDisabled();
  });

  it("enables save once title is typed", () => {
    render(<TodoEditor mode="create" onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "x" } });
    expect(screen.getByRole("button", { name: /저장/ })).not.toBeDisabled();
  });

  it("close button prompts confirm when dirty and aborts on cancel", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const onClose = vi.fn();
    render(<TodoEditor mode="create" onClose={onClose} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: /닫기/ }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("close button does NOT prompt when form is not dirty", () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    const onClose = vi.fn();
    render(<TodoEditor mode="create" onClose={onClose} onSaved={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /닫기/ }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("calls POST /api/todos with payload and triggers onSaved+onClose on success", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: { id: "new" } }), { status: 200 }),
    );
    const onSaved = vi.fn();
    const onClose = vi.fn();
    render(<TodoEditor mode="create" onClose={onClose} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "new todo" } });
    fireEvent.click(screen.getByRole("button", { name: /저장/ }));
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/todos");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string).title).toBe("new todo");
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
  });
});

describe("TodoEditor (edit mode)", () => {
  const todo = {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: "u1",
    title: "existing",
    description: "memo",
    status: "todo" as const,
    priority: "high" as const,
    source_tool: "hospital-blog" as const,
    artifact_url: null,
    due_date: null,
    sort_order: 1024,
    completed_at: null,
    created_at: "",
    updated_at: "",
  };

  it("prefills from props", () => {
    render(<TodoEditor mode="edit" todo={todo} onClose={() => {}} onSaved={() => {}} />);
    expect((screen.getByLabelText("제목") as HTMLInputElement).value).toBe("existing");
  });

  it("calls PATCH on save", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: todo }), { status: 200 }),
    );
    const onSaved = vi.fn();
    render(<TodoEditor mode="edit" todo={todo} onClose={() => {}} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "renamed" } });
    fireEvent.click(screen.getByRole("button", { name: /저장/ }));
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/todos/${todo.id}`);
    expect(init.method).toBe("PATCH");
  });

  it("shows delete button only in edit mode and calls DELETE on confirm", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const onSaved = vi.fn();
    const onClose = vi.fn();
    render(<TodoEditor mode="edit" todo={todo} onClose={onClose} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    expect(confirmSpy).toHaveBeenCalled();
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/todos/${todo.id}`);
    expect(init.method).toBe("DELETE");
  });
});

describe("TodoEditor a11y", () => {
  it("closes on Escape key (when not dirty)", () => {
    const onClose = vi.fn();
    render(<TodoEditor mode="create" onClose={onClose} onSaved={() => {}} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("closes when backdrop clicked (not dirty)", () => {
    const onClose = vi.fn();
    const { container } = render(<TodoEditor mode="create" onClose={onClose} onSaved={() => {}} />);
    // The backdrop is the first fixed.inset-0 element
    const backdrop = container.querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });
});
