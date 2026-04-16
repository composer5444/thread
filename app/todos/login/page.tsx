"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const queryError = params.get("error");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.status === 204) {
        setSent(true);
      } else if (res.status === 400) {
        setError("올바른 이메일을 입력해주세요.");
      } else {
        setError("로그인 링크 발송 실패. 잠시 후 다시 시도해주세요.");
      }
    } catch {
      setError("네트워크 오류. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">로그인</h1>
      {queryError === "expired" && (
        <p className="text-sm text-red-600">링크가 만료되었습니다. 다시 요청해주세요.</p>
      )}
      {queryError === "missing" && (
        <p className="text-sm text-red-600">유효하지 않은 로그인 링크입니다.</p>
      )}
      {sent ? (
        <div className="rounded border border-green-300 bg-green-50 p-3 text-sm">
          📧 <strong>{email}</strong>로 매직 링크를 보냈습니다. 이메일을 확인해주세요.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">
            이메일
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm"
              aria-label="이메일"
              disabled={busy}
            />
          </label>
          <button
            type="submit"
            disabled={busy || email.length === 0}
            className="w-full rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {busy ? "보내는 중…" : "매직 링크 받기"}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Suspense fallback={<p className="text-sm text-gray-500">로딩…</p>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
