import { mutate } from "swr";

export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      // Spec §2: on 401, redirect to /login AND clear SWR cache.
      // Global mutate with a matcher fn + undefined data + no revalidate
      // drops every cached key without triggering refetch.
      // See https://swr.vercel.app/docs/mutation#global-mutate
      await mutate(() => true, undefined, { revalidate: false });
      window.location.href = "/todos/login";
    }
    throw new Error("UNAUTHENTICATED");
  }
  if (!res.ok) throw new Error(`request failed: ${res.status}`);
  const json = await res.json();
  return json.data as T;
}
