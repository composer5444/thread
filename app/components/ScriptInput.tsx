"use client";

import { useState } from "react";

export default function ScriptInput({
  onSubmit,
  loading,
}: {
  onSubmit: (script: string) => void;
  loading: boolean;
}) {
  const [script, setScript] = useState("");

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && e.ctrlKey && script.trim()) {
      onSubmit(script.trim());
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">📝 대본 입력</h2>
        <span className="text-xs text-zinc-500">Ctrl + Enter로 분석 시작</span>
      </div>
      <textarea
        value={script}
        onChange={(e) => setScript(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={`대본을 입력하세요...\n\n예시:\n[씬1] 카페 안. 지수가 창가에 앉아 커피를 마시고 있다.\n지수: (혼잣말) 오늘도 아무 일 없는 하루...\n[씬2] 문이 열리며 민호가 들어온다.\n민호: 지수야! 드디어 찾았다!`}
        rows={12}
        disabled={loading}
        className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-purple-500 resize-y disabled:opacity-50"
      />
      <button
        onClick={() => script.trim() && onSubmit(script.trim())}
        disabled={!script.trim() || loading}
        className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <span className="animate-spin">⏳</span>
            대본 분석 중...
          </>
        ) : (
          "대본 분석하기"
        )}
      </button>
    </div>
  );
}
