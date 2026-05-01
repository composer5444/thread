"use client";

import { useState } from "react";

type Review = {
  passed: boolean;
  score?: number;
  overall_score?: number;
  violation_count?: number;
  violations?: { category: string; offending_text: string; suggested_fix: string }[];
  scores?: Record<string, number>;
  fix_suggestions?: string[];
};

type PipelineResult = {
  status: "ok" | "failed";
  keyword: string;
  run_dir: string;
  decision: "APPROVE" | "NO_GO";
  draft?: { title: string; markdown: string; wordCount: number; h2Count: number };
  reviews: {
    medical_law: Review;
    seo_qa: Review;
    readability_trust: Review;
  };
  editor_commentary?: string;
  metrics: {
    urls_found: number;
    parsed_posts: number;
    common_subtopics: number;
    qualifying_morphemes: number;
  };
  error?: string;
};

export default function HospitalBlogPage() {
  const [keyword, setKeyword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<string>("");

  async function run() {
    if (!keyword.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setStage("스크래핑 → 파싱 → 분석 → 초안 → 검수 (최대 5분 소요)");

    try {
      const res = await fetch("/api/hospital-blog/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, apiKey: apiKey || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Pipeline failed");
      } else {
        setResult(data);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      setStage("");
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="border-b border-[#1e1e1e] bg-[#0a0a0a]/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold bg-gradient-to-r from-[#ef4444] to-[#f59e0b] bg-clip-text text-transparent">
            병원 블로그 마케팅 자동화
          </h1>
          <div className="text-xs text-gray-500">10 agents · editor-in-chief</div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Input card */}
        <section className="bg-[#141414] border border-[#1e1e1e] rounded-2xl p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              검색 키워드
            </label>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="예: 강남 임플란트"
              className="w-full px-4 py-3 bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-[#667eea] transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Anthropic API Key <span className="text-gray-500">(env 설정 시 생략)</span>
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full px-4 py-3 bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-[#667eea] transition"
              disabled={loading}
            />
          </div>

          <button
            onClick={run}
            disabled={loading || !keyword.trim()}
            className="w-full py-3 bg-gradient-to-r from-[#ef4444] to-[#f59e0b] text-white font-semibold rounded-xl disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition"
          >
            {loading ? "파이프라인 실행 중…" : "파이프라인 실행"}
          </button>

          {loading && stage && (
            <div className="text-sm text-gray-400 text-center animate-pulse">{stage}</div>
          )}
        </section>

        {/* Error */}
        {error && (
          <div className="bg-red-950/40 border border-red-900 rounded-xl p-4 text-red-300 text-sm whitespace-pre-wrap">
            {error}
          </div>
        )}

        {/* Result */}
        {result && (
          <>
            <DecisionBanner decision={result.decision} />

            <MetricsGrid result={result} />

            <ReviewPanel
              title="의료법 검수"
              review={result.reviews.medical_law}
              kind="medical"
            />
            <ReviewPanel title="SEO 구조 검수" review={result.reviews.seo_qa} kind="seo" />
            <ReviewPanel
              title="가독성 + 신뢰감"
              review={result.reviews.readability_trust}
              kind="readability"
            />

            {result.editor_commentary && (
              <section className="bg-gradient-to-br from-[#1a0e0e] to-[#141414] border border-[#ef4444]/30 rounded-2xl p-6">
                <h2 className="text-lg font-bold mb-3 text-[#f59e0b]">
                  🎩 편집장 (팀장) 최종 코멘터리
                </h2>
                <p className="text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {result.editor_commentary}
                </p>
              </section>
            )}

            {result.draft && (
              <section className="bg-[#141414] border border-[#1e1e1e] rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-white">📝 최종 초안</h2>
                  <div className="text-xs text-gray-500">
                    {result.draft.wordCount}자 · H2 {result.draft.h2Count}개
                  </div>
                </div>
                <pre className="text-gray-200 text-sm whitespace-pre-wrap font-mono bg-[#0a0a0a] p-4 rounded-xl border border-[#1e1e1e] max-h-[600px] overflow-y-auto">
                  {result.draft.markdown}
                </pre>
              </section>
            )}

            <div className="text-xs text-gray-600 text-center font-mono">
              run_dir: {result.run_dir}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function DecisionBanner({ decision }: { decision: "APPROVE" | "NO_GO" }) {
  const isApprove = decision === "APPROVE";
  return (
    <div
      className={`rounded-2xl p-6 border ${
        isApprove
          ? "bg-gradient-to-r from-green-950/40 to-emerald-950/40 border-green-800"
          : "bg-gradient-to-r from-red-950/40 to-orange-950/40 border-red-800"
      }`}
    >
      <div className="flex items-center gap-4">
        <div className={`text-5xl ${isApprove ? "text-green-400" : "text-red-400"}`}>
          {isApprove ? "✓" : "✗"}
        </div>
        <div>
          <div className="text-2xl font-bold">
            {isApprove ? "APPROVE — 발행 승인" : "NO-GO — 검수 실패"}
          </div>
          <div className="text-sm text-gray-400">
            {isApprove
              ? "편집장이 최종 승인했습니다. 초안을 발행할 수 있습니다."
              : "검수 단계에서 블로커가 발견되었습니다. 초안 수정이 필요합니다."}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricsGrid({ result }: { result: PipelineResult }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Metric label="수집한 경쟁글" value={`${result.metrics.urls_found}개`} />
      <Metric label="파싱 성공" value={`${result.metrics.parsed_posts}개`} />
      <Metric label="공통 소주제" value={`${result.metrics.common_subtopics}개`} />
      <Metric label="SEO 형태소 (10+)" value={`${result.metrics.qualifying_morphemes}개`} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#141414] border border-[#1e1e1e] rounded-xl p-4">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="text-xl font-bold text-white">{value}</div>
    </div>
  );
}

function ReviewPanel({
  title,
  review,
  kind,
}: {
  title: string;
  review: Review;
  kind: "medical" | "seo" | "readability";
}) {
  return (
    <section className="bg-[#141414] border border-[#1e1e1e] rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">{title}</h2>
        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold ${
            review.passed
              ? "bg-green-950/60 text-green-300 border border-green-800"
              : "bg-red-950/60 text-red-300 border border-red-800"
          }`}
        >
          {review.passed ? "PASS" : "FAIL"}
        </span>
      </div>

      {kind === "medical" && (
        <div className="space-y-2">
          <div className="text-sm text-gray-400">
            위반 {review.violation_count ?? 0}건
          </div>
          {(review.violations || []).map((v, i) => (
            <div key={i} className="bg-[#0a0a0a] border border-red-900/40 rounded-lg p-3 text-sm">
              <div className="text-red-300 font-semibold">[{v.category}] {v.offending_text}</div>
              <div className="text-gray-400 mt-1">→ {v.suggested_fix}</div>
            </div>
          ))}
        </div>
      )}

      {kind === "seo" && (
        <div className="space-y-2">
          <div className="text-3xl font-bold text-white">{review.score ?? 0}/100</div>
          {(review.fix_suggestions || []).map((s, i) => (
            <div key={i} className="text-sm text-gray-400">• {s}</div>
          ))}
        </div>
      )}

      {kind === "readability" && (
        <div className="space-y-3">
          <div className="text-3xl font-bold text-white">{review.overall_score ?? 0}/100</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {Object.entries(review.scores || {}).map(([k, v]) => (
              <div key={k} className="bg-[#0a0a0a] rounded-lg p-2 text-center">
                <div className="text-xs text-gray-500">{k}</div>
                <div className="text-lg font-bold text-white">{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
