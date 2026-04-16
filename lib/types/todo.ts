import { z } from "zod";

export const TodoStatus = z.enum(["todo", "doing", "done"]);
export type TodoStatus = z.infer<typeof TodoStatus>;

export const Priority = z.enum(["high", "normal", "low"]);
export type Priority = z.infer<typeof Priority>;

export const SourceTool = z.enum(["manual", "hospital-blog", "shortform", "threads"]);
export type SourceTool = z.infer<typeof SourceTool>;
// Alias: explicit *-Schema name for callers that want to distinguish the zod
// schema from the inferred type. Same runtime value as `SourceTool`.
export const SourceToolSchema = SourceTool;

const titleSchema = z
  .string()
  .min(1)
  .max(200)
  .refine((s) => s.trim().length > 0, { message: "title cannot be whitespace-only" });

const urlSchema = z
  .url()
  .refine((u) => /^https?:\/\//i.test(u), { message: "url must be http or https" });

export const TodoCreateSchema = z.object({
  title: titleSchema,
  description: z.string().max(10_000).optional(),
  status: TodoStatus.optional(),
  priority: Priority.optional(),
  source_tool: SourceTool.optional(),
  artifact_url: urlSchema.optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type TodoCreate = z.infer<typeof TodoCreateSchema>;

// Clearable fields accept `null` on PATCH so the editor can wipe a previously-set
// value (gap-detector finding: JSON.stringify drops `undefined`, so sending
// `undefined` from the editor silently left the DB value intact).
export const TodoPatchSchema = z.object({
  title: titleSchema.optional(),
  description: z.string().max(10_000).nullable().optional(),
  status: TodoStatus.optional(),
  priority: Priority.optional(),
  source_tool: SourceTool.optional(),
  artifact_url: urlSchema.nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export type TodoPatch = z.infer<typeof TodoPatchSchema>;

export const ReorderSchema = z.object({
  id: z.uuid(),
  status: TodoStatus,
  sort_order: z.number().int().nonnegative(),
  // Spec §3: "If gap < 1, rebalance the entire column to 1024, 2048, …
  // in a single transaction." When the client detects a sort_order
  // collision (via `sortOrderBetween → { rebalance: true }`), it sends
  // the full ordered set of `{id, sort_order}` for the affected column.
  // The server persists each entry sequentially (bkend has no batch
  // PATCH); on partial failure the column is eventually reconciled on
  // next list revalidation — acceptable given "Rare." per spec §3.
  rebalance: z
    .array(
      z.object({
        id: z.uuid(),
        sort_order: z.number().int().nonnegative(),
      }),
    )
    .optional(),
});
export type Reorder = z.infer<typeof ReorderSchema>;

export interface Todo {
  id: string;
  user_id: string;
  title: string;
  description?: string | null;
  status: TodoStatus;
  priority: Priority;
  source_tool: SourceTool;
  artifact_url?: string | null;
  due_date?: string | null;
  sort_order: number;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}
