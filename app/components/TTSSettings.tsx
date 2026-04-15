"use client";

import { useState, useRef } from "react";
import { TTSSettings, TTS_VOICES, TTS_LANGS } from "../lib/types";

export default function TTSSettingsPanel({
  settings,
  onChange,
}: {
  settings: TTSSettings;
  onChange: (settings: TTSSettings) => void;
}) {
  const [testText, setTestText] = useState("안녕하세요, 테스트 음성입니다.");
  const [testing, setTesting] = useState(false);
  const [testAudio, setTestAudio] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  async function handleTest() {
    setTesting(true);
    setTestAudio(null);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: testText,
          voice: settings.voice,
          speed: settings.speed,
          lang: settings.lang,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "TTS failed");
      }

      const { audio } = await res.json();
      setTestAudio(audio);
      // Auto-play
      setTimeout(() => audioRef.current?.play(), 100);
    } catch (err) {
      alert("음성 테스트 실패: " + (err instanceof Error ? err.message : ""));
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 space-y-4">
      <h3 className="text-sm font-medium text-white">🎙️ TTS 설정 (Supertonic)</h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Voice */}
        <div>
          <label className="block text-xs text-zinc-500 mb-1">목소리</label>
          <select
            value={settings.voice}
            onChange={(e) => onChange({ ...settings, voice: e.target.value })}
            className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <optgroup label="남성">
              {TTS_VOICES.filter((v) => v.gender === "male").map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.id})</option>
              ))}
            </optgroup>
            <optgroup label="여성">
              {TTS_VOICES.filter((v) => v.gender === "female").map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.id})</option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* Speed */}
        <div>
          <label className="block text-xs text-zinc-500 mb-1">
            속도: {settings.speed.toFixed(2)}x
          </label>
          <input
            type="range"
            min="0.7"
            max="1.5"
            step="0.05"
            value={settings.speed}
            onChange={(e) => onChange({ ...settings, speed: parseFloat(e.target.value) })}
            className="w-full accent-purple-500"
          />
          <div className="flex justify-between text-[10px] text-zinc-600">
            <span>느리게</span>
            <span>보통</span>
            <span>빠르게</span>
          </div>
        </div>

        {/* Language */}
        <div>
          <label className="block text-xs text-zinc-500 mb-1">언어</label>
          <select
            value={settings.lang}
            onChange={(e) => onChange({ ...settings, lang: e.target.value })}
            className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500"
          >
            {TTS_LANGS.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Test area */}
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <label className="block text-xs text-zinc-500 mb-1">테스트 문장</label>
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            placeholder="테스트할 문장을 입력하세요"
            className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500"
          />
        </div>
        <button
          onClick={handleTest}
          disabled={testing || !testText.trim()}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap flex items-center gap-1.5"
        >
          {testing ? (
            <>
              <span className="animate-spin text-xs">⏳</span>
              생성 중
            </>
          ) : (
            "🔊 테스트"
          )}
        </button>
      </div>

      {testAudio && (
        <audio ref={audioRef} src={testAudio} controls className="w-full h-8" />
      )}
    </div>
  );
}
