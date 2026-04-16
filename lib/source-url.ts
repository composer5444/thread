import type { SourceTool } from "@/lib/types/todo";

/**
 * Build a URL for the Board's source-tool filter.
 *
 * Spec §5 Interaction: "Filter chip → client-side filter on SWR data +
 * URL query ?source=… for refresh persistence."
 *
 * Pure function so we can unit-test URL-building without mocking
 * next/navigation. Board calls this and hands the result to
 * router.replace() (not pushed — chip changes shouldn't pollute history).
 *
 * - When `next` is set → writes/overwrites ?source=<next>
 * - When `next` is null → deletes the `source` param
 * - Preserves any other existing params
 */
export function buildSourceUrl(
  basePath: string,
  current: URLSearchParams,
  next: SourceTool | null,
): string {
  const params = new URLSearchParams(current.toString());
  if (next) params.set("source", next);
  else params.delete("source");
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
