export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/todos/login";
    }
    throw new Error("UNAUTHENTICATED");
  }
  if (!res.ok) throw new Error(`request failed: ${res.status}`);
  const json = await res.json();
  return json.data as T;
}
