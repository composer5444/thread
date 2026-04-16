"use client";

import { authChannel } from "@/lib/auth-channel";

export function LogoutButton() {
  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // swallow — we still want to force-logout client-side
    }
    authChannel()?.postMessage("logout");
    window.location.href = "/todos/login";
  }

  return (
    <button
      type="button"
      aria-label="로그아웃"
      onClick={logout}
      className="text-xs text-gray-600 underline"
    >
      로그아웃
    </button>
  );
}
