"use client";

import { useState, useEffect, useCallback } from "react";

interface Profile {
  id: string;
  name: string;
  industry: string;
  tone: string;
  keywords: string;
  description: string;
  createdAt: string;
}

const PROFILES_STORAGE_KEY = "threads-profiles";

const CONTENT_TYPES = [
  { value: "insight", label: "인사이트/팁" },
  { value: "story", label: "스토리텔링" },
  { value: "opinion", label: "의견/주장" },
  { value: "curation", label: "큐레이션" },
  { value: "question", label: "질문형" },
  { value: "review", label: "리뷰/후기" },
];

const TARGET_AUDIENCES = ["일반", "2030 직장인", "자영업자/소상공인", "학생", "크리에이터"];

const EMOTIONS = [
  { value: "professional", label: "전문적" },
  { value: "friendly", label: "친근한" },
  { value: "witty", label: "위트있는" },
  { value: "passionate", label: "열정적" },
  { value: "calm", label: "차분한" },
  { value: "provocative", label: "도발적" },
];

const HOOKS = [
  { value: "counter", label: "반전/역발상" },
  { value: "number", label: "숫자 활용" },
  { value: "question_hook", label: "질문형" },
  { value: "empathy", label: "공감형" },
  { value: "authority", label: "권위형" },
  { value: "shock", label: "충격형" },
  { value: "confession", label: "고백형" },
  { value: "list", label: "리스트형" },
  { value: "trend", label: "트렌드" },
];

// localStorage 헬퍼: SSR 안전 + JSON 파싱 안전
function readProfiles(): Profile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: Profile[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
}

export default function AIWriter() {
  const [contentType, setContentType] = useState("insight");
  const [targetAudience, setTargetAudience] = useState("일반");
  const [emotion, setEmotion] = useState("professional");
  const [hookingPoint, setHookingPoint] = useState("counter");
  const [charCount, setCharCount] = useState(300);
  const [topic, setTopic] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postResult, setPostResult] = useState<{ success: boolean; message: string } | null>(null);

  // 프로필 (localStorage 기반)
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<string>("");
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", industry: "", tone: "", keywords: "", description: "" });

  const loadProfiles = useCallback(() => {
    setProfiles(readProfiles());
  }, []);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  // 글자수 계산 (네이버 기준: 공백 포함)
  const currentCharCount = result.length;
  const charRatio = charCount > 0 ? Math.min(currentCharCount / charCount, 1.5) : 0;

  async function generate() {
    if (!topic.trim()) return;
    setLoading(true);
    setResult("");
    setPostResult(null);
    try {
      const profile = profiles.find((p) => p.id === selectedProfile);
      const profileContext = profile
        ? `회사명: ${profile.name}\n업종: ${profile.industry}\n톤앤매너: ${profile.tone}\n키워드: ${profile.keywords}\n설명: ${profile.description}`
        : undefined;

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType, targetAudience, emotion, hookingPoint, charCount, topic, profileContext }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResult(data.text);
    } catch (e: unknown) {
      setResult("오류: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function postToThreads() {
    if (!result.trim()) return;
    setPosting(true);
    setPostResult(null);
    try {
      const res = await fetch("/api/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: result }),
      });
      const data = await res.json();
      if (data.success) {
        setPostResult({ success: true, message: "포스팅 완료! ID: " + data.id });
      } else {
        setPostResult({ success: false, message: data.error || "포스팅 실패" });
      }
    } catch (e: unknown) {
      setPostResult({ success: false, message: (e as Error).message });
    } finally {
      setPosting(false);
    }
  }

  function saveProfile() {
    if (!profileForm.name.trim()) return;
    const current = readProfiles();
    if (current.length >= 100) {
      alert("프로필은 최대 100개까지 저장 가능합니다.");
      return;
    }
    const next: Profile = {
      id: Date.now().toString(36),
      name: profileForm.name,
      industry: profileForm.industry,
      tone: profileForm.tone,
      keywords: profileForm.keywords,
      description: profileForm.description,
      createdAt: new Date().toISOString(),
    };
    writeProfiles([...current, next]);
    setProfileForm({ name: "", industry: "", tone: "", keywords: "", description: "" });
    setShowProfileForm(false);
    loadProfiles();
  }

  function deleteProfile(id: string) {
    const next = readProfiles().filter((p) => p.id !== id);
    writeProfiles(next);
    if (selectedProfile === id) setSelectedProfile("");
    loadProfiles();
  }

  return (
    <div className="space-y-6">
      {/* 고객사 프로필 */}
      <section className="bg-[#141414] border border-[#1e1e1e] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-300">고객사 프로필</h2>
          <button onClick={() => setShowProfileForm(!showProfileForm)} className="text-xs text-[#667eea] hover:underline">
            {showProfileForm ? "취소" : "+ 새 프로필"}
          </button>
        </div>

        {showProfileForm && (
          <div className="space-y-3 mb-4 p-4 bg-[#0a0a0a] rounded-lg border border-[#1e1e1e]">
            {(["name", "industry", "tone", "keywords", "description"] as const).map((field) => (
              <input
                key={field}
                placeholder={{ name: "회사명", industry: "업종", tone: "톤앤매너", keywords: "주요 키워드", description: "설명" }[field]}
                value={profileForm[field]}
                onChange={(e) => setProfileForm({ ...profileForm, [field]: e.target.value })}
                className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-[#667eea] focus:outline-none"
              />
            ))}
            <button onClick={saveProfile} className="w-full py-2 bg-[#667eea] rounded-lg text-sm font-medium hover:bg-[#5a6fd6] transition">
              저장
            </button>
          </div>
        )}

        <select
          value={selectedProfile}
          onChange={(e) => setSelectedProfile(e.target.value)}
          className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white focus:border-[#667eea] focus:outline-none"
        >
          <option value="">프로필 없음 (기본)</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>{p.name} - {p.industry}</option>
          ))}
        </select>

        {selectedProfile && (
          <button onClick={() => deleteProfile(selectedProfile)} className="mt-2 text-xs text-red-400 hover:underline">
            이 프로필 삭제
          </button>
        )}
      </section>

      {/* 설정 */}
      <section className="bg-[#141414] border border-[#1e1e1e] rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-gray-300">콘텐츠 설정</h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">콘텐츠 유형</label>
            <select value={contentType} onChange={(e) => setContentType(e.target.value)} className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white focus:border-[#667eea] focus:outline-none">
              {CONTENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">타겟 독자</label>
            <select value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white focus:border-[#667eea] focus:outline-none">
              {TARGET_AUDIENCES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">감정/톤</label>
            <select value={emotion} onChange={(e) => setEmotion(e.target.value)} className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white focus:border-[#667eea] focus:outline-none">
              {EMOTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">후킹 방식</label>
            <select value={hookingPoint} onChange={(e) => setHookingPoint(e.target.value)} className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white focus:border-[#667eea] focus:outline-none">
              {HOOKS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 mb-1 block">글자수 ({charCount}자)</label>
          <input type="range" min={50} max={500} step={10} value={charCount} onChange={(e) => setCharCount(Number(e.target.value))}
            className="w-full accent-[#667eea]" />
          <div className="flex justify-between text-xs text-gray-600">
            <span>50자</span><span>500자</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 mb-1 block">주제</label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="글의 주제를 입력하세요..."
            rows={3}
            className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 resize-none focus:border-[#667eea] focus:outline-none"
          />
        </div>

        <button
          onClick={generate}
          disabled={loading || !topic.trim()}
          className="w-full py-3 bg-gradient-to-r from-[#667eea] to-[#764ba2] rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
        >
          {loading ? "생성 중..." : "AI 글 생성"}
        </button>
      </section>

      {/* 결과 */}
      {result && (
        <section className="bg-[#141414] border border-[#1e1e1e] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-300">생성 결과</h2>
            <div className="flex items-center gap-3">
              <span className={`text-xs font-medium ${charRatio > 1.1 ? "text-red-400" : charRatio > 0.9 ? "text-green-400" : "text-yellow-400"}`}>
                {currentCharCount}자 / {charCount}자
              </span>
              {/* 원형 진행바 */}
              <svg width="32" height="32" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15" fill="none" stroke="#1e1e1e" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15" fill="none"
                  stroke={charRatio > 1.1 ? "#f43f5e" : charRatio > 0.9 ? "#22c55e" : "#eab308"}
                  strokeWidth="3" strokeDasharray={`${Math.min(charRatio, 1) * 94.2} 94.2`}
                  strokeLinecap="round" transform="rotate(-90 18 18)"
                />
              </svg>
            </div>
          </div>

          <textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            rows={8}
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-white resize-none focus:border-[#667eea] focus:outline-none leading-relaxed"
          />

          <div className="flex gap-3">
            <button
              onClick={() => navigator.clipboard.writeText(result)}
              className="flex-1 py-2.5 border border-[#2a2a2a] rounded-xl text-sm hover:bg-[#1e1e1e] transition"
            >
              복사
            </button>
            <button
              onClick={postToThreads}
              disabled={posting}
              className="flex-1 py-2.5 bg-gradient-to-r from-[#667eea] to-[#764ba2] rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
            >
              {posting ? "포스팅 중..." : "Threads 포스팅"}
            </button>
          </div>

          {postResult && (
            <div className={`text-sm p-3 rounded-lg ${postResult.success ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
              {postResult.message}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
