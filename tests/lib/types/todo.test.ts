import { describe, it, expect } from "vitest";
import { TodoCreateSchema, TodoPatchSchema, TodoStatus, Priority, SourceTool } from "@/lib/types/todo";

describe("TodoCreateSchema", () => {
  it("accepts minimal valid payload", () => {
    expect(TodoCreateSchema.safeParse({ title: "x" }).success).toBe(true);
  });
  it("rejects empty title", () => {
    expect(TodoCreateSchema.safeParse({ title: "" }).success).toBe(false);
  });
  it("rejects whitespace-only title", () => {
    expect(TodoCreateSchema.safeParse({ title: "   " }).success).toBe(false);
  });
  it("rejects title > 200 chars", () => {
    expect(TodoCreateSchema.safeParse({ title: "a".repeat(201) }).success).toBe(false);
  });
  it("rejects bad URL", () => {
    expect(TodoCreateSchema.safeParse({ title: "x", artifact_url: "ftp://x" }).success).toBe(false);
  });
  it("accepts http and https artifact_url", () => {
    expect(TodoCreateSchema.safeParse({ title: "x", artifact_url: "http://a.com" }).success).toBe(true);
    expect(TodoCreateSchema.safeParse({ title: "x", artifact_url: "https://a.com" }).success).toBe(true);
  });
  it("accepts past due_date", () => {
    expect(TodoCreateSchema.safeParse({ title: "x", due_date: "2000-01-01" }).success).toBe(true);
  });
});

describe("enums", () => {
  it("TodoStatus values", () => {
    expect(TodoStatus.options).toEqual(["todo", "doing", "done"]);
  });
  it("Priority values", () => {
    expect(Priority.options).toEqual(["high", "normal", "low"]);
  });
  it("SourceTool values", () => {
    expect(SourceTool.options).toEqual(["manual", "hospital-blog", "shortform", "threads"]);
  });
});

describe("TodoPatchSchema", () => {
  it("accepts empty object (all optional)", () => {
    expect(TodoPatchSchema.safeParse({}).success).toBe(true);
  });
  it("validates title length when provided", () => {
    expect(TodoPatchSchema.safeParse({ title: "" }).success).toBe(false);
  });
});
