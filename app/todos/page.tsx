import { Suspense } from "react";
import { redirect } from "next/navigation";
import { bkend } from "@/lib/bkend";
import { Board } from "./components/Board";
import { LogoutButton } from "./components/LogoutButton";

export default async function TodosPage() {
  const user = await bkend.me();
  if (!user) redirect("/todos/login");

  return (
    <main className="mx-auto max-w-6xl p-6">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">할일</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">📧 {user.email}</span>
          <LogoutButton />
        </div>
      </header>
      <Suspense fallback={<p className="text-sm text-gray-500">로딩…</p>}>
        <Board />
      </Suspense>
    </main>
  );
}
