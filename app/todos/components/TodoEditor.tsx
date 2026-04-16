"use client";

import { useEffect, useRef, useState } from "react";
import type { Todo, TodoCreate, TodoPatch, TodoStatus, Priority, SourceTool } from "@/lib/types/todo";

interface Props {
  mode: "create" | "edit";
  todo?: Todo;
  onClose: () => void;
  onSaved: () => void;
}

const STATUS_OPTIONS: TodoStatus[] = ["todo", "doing", "done"];
const PRIORITY_OPTIONS: Priority[] = ["high", "normal", "low"];
const SOURCE_OPTIONS: SourceTool[] = ["manual", "hospital-blog", "shortform", "threads"];

export function TodoEditor({ mode, todo, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(todo?.title ?? "");
  const [description, setDescription] = useState(todo?.description ?? "");
  const [status, setStatus] = useState<TodoStatus>(todo?.status ?? "todo");
  const [priority, setPriority] = useState<Priority>(todo?.priority ?? "normal");
  const [source, setSource] = useState<SourceTool>(todo?.source_tool ?? "manual");
  const [artifactUrl, setArtifactUrl] = useState(todo?.artifact_url ?? "");
  const [dueDate, setDueDate] = useState(todo?.due_date ?? "");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setDirty(false); }, [todo?.id]);

  // Auto-focus title on mount
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // ESC to close
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") attemptClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty]);

  function bind<T>(setter: (v: T) => void) {
    return (v: T) => { setter(v); setDirty(true); };
  }

  function attemptClose() {
    if (dirty && !window.confirm("저장하지 않은 변경이 있습니다. 닫을까요?")) return;
    onClose();
  }

  // Focus trap on Tab / Shift-Tab
  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const root = dialogRef.current;
    if (!root) return;
    const focusables = root.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const list = Array.from(focusables).filter((el) => !el.hasAttribute("disabled"));
    if (list.length === 0) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function save() {
    setSaving(true);
    // On PATCH, empty field → `null` so the server clears it (JSON.stringify drops
    // `undefined`, which would otherwise leave the DB value intact — gap-detector bug).
    // On POST (create), empty field → `undefined` so it's not sent (bkend default applies).
    const emptyValue = mode === "create" ? undefined : null;
    const payload: TodoCreate | TodoPatch = {
      title: title.trim(),
      description: description || emptyValue,
      status,
      priority,
      source_tool: source,
      artifact_url: artifactUrl || emptyValue,
      due_date: dueDate || emptyValue,
    };
    const url = mode === "create" ? "/api/todos" : `/api/todos/${todo!.id}`;
    const method = mode === "create" ? "POST" : "PATCH";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setDirty(false);
        onSaved();
        onClose();
      } else {
        alert("저장 실패. 잠시 후 다시 시도해주세요.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteTodo() {
    if (!todo || !window.confirm("정말 삭제할까요?")) return;
    const res = await fetch(`/api/todos/${todo.id}`, { method: "DELETE" });
    if (res.ok || res.status === 204) {
      onSaved();
      onClose();
    }
  }

  const canSave = !saving && title.trim().length > 0;

  return (
    <>
      {/* Backdrop — click to close */}
      <div
        className="fixed inset-0 z-40 bg-black/20"
        onClick={attemptClose}
        aria-hidden="true"
      />
      {/* Dialog */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="fixed inset-y-0 right-0 z-50 flex w-96 flex-col gap-3 bg-white p-4 shadow-xl"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{mode === "create" ? "새 할일" : "할일 편집"}</h2>
          <button aria-label="닫기" onClick={attemptClose}>✕</button>
        </div>

        <label className="text-sm">
          제목
          <input
            ref={titleRef}
            aria-label="제목"
            className="mt-1 w-full rounded border px-2 py-1"
            value={title}
            onChange={(e) => bind(setTitle)(e.target.value)}
            maxLength={200}
          />
        </label>

        <label className="text-sm">
          설명
          <textarea
            aria-label="설명"
            className="mt-1 min-h-24 w-full rounded border px-2 py-1"
            value={description}
            onChange={(e) => bind(setDescription)(e.target.value)}
          />
        </label>

        <label className="text-sm">
          상태
          <select
            aria-label="상태"
            className="mt-1 w-full rounded border px-2 py-1"
            value={status}
            onChange={(e) => bind(setStatus)(e.target.value as TodoStatus)}
          >
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label className="text-sm">
          우선순위
          <select
            aria-label="우선순위"
            className="mt-1 w-full rounded border px-2 py-1"
            value={priority}
            onChange={(e) => bind(setPriority)(e.target.value as Priority)}
          >
            {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>

        <label className="text-sm">
          소스 도구
          <select
            aria-label="소스 도구"
            className="mt-1 w-full rounded border px-2 py-1"
            value={source}
            onChange={(e) => bind(setSource)(e.target.value as SourceTool)}
          >
            {SOURCE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label className="text-sm">
          원본 링크
          <input
            aria-label="원본 링크"
            className="mt-1 w-full rounded border px-2 py-1"
            value={artifactUrl}
            onChange={(e) => bind(setArtifactUrl)(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="text-sm">
          마감일
          <input
            type="date"
            aria-label="마감일"
            className="mt-1 w-full rounded border px-2 py-1"
            value={dueDate}
            onChange={(e) => bind(setDueDate)(e.target.value)}
          />
        </label>

        <div className="mt-auto flex justify-between">
          {mode === "edit" && (
            <button className="text-sm text-red-600" onClick={deleteTodo}>삭제</button>
          )}
          <button
            className="ml-auto rounded bg-black px-3 py-1 text-sm text-white disabled:opacity-50"
            disabled={!canSave}
            onClick={save}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </div>
    </>
  );
}
