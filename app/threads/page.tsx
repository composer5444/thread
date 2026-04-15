"use client";

import { useState } from "react";
import AIWriter from "./components/AIWriter";
import Collector from "./components/Collector";

type Tab = "writer" | "collector";

export default function ThreadsPage() {
  const [tab, setTab] = useState<Tab>("writer");

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* 헤더 */}
      <header className="border-b border-[#1e1e1e] bg-[#0a0a0a]/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold bg-gradient-to-r from-[#667eea] to-[#764ba2] bg-clip-text text-transparent">
            Threads Manager
          </h1>
          <div className="flex gap-1 bg-[#141414] p-1 rounded-xl border border-[#1e1e1e]">
            <button
              onClick={() => setTab("writer")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === "writer"
                  ? "bg-gradient-to-r from-[#667eea] to-[#764ba2] text-white shadow-lg"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              AI 글쓰기
            </button>
            <button
              onClick={() => setTab("collector")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === "collector"
                  ? "bg-gradient-to-r from-[#667eea] to-[#764ba2] text-white shadow-lg"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              콘텐츠 수집
            </button>
          </div>
        </div>
      </header>

      {/* 콘텐츠 */}
      <main className="max-w-3xl mx-auto px-4 py-8">
        {tab === "writer" ? <AIWriter /> : <Collector />}
      </main>
    </div>
  );
}
