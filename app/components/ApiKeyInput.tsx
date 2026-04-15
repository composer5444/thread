"use client";

import { useState, useEffect, useRef } from "react";

function KeyRow({
  label,
  storageKey,
  placeholder,
  description,
  onKeyChange,
}: {
  label: string;
  storageKey: string;
  placeholder: string;
  description: string;
  onKeyChange: (key: string) => void;
}) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const savedRef = useRef("");

  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    // Clean up old Claude keys
    if (storageKey === "gemini-api-key" && stored && stored.startsWith("sk-ant-")) {
      localStorage.removeItem(storageKey);
      return;
    }
    if (stored) {
      setValue(stored);
      savedRef.current = stored;
      setSaved(true);
      onKeyChange(stored);
    }
  }, [storageKey, onKeyChange]);

  function handleChange(v: string) {
    setValue(v);
    setDirty(v !== savedRef.current);
    setSaved(false);
  }

  function handleSave() {
    if (!value.trim()) return;
    localStorage.setItem(storageKey, value.trim());
    savedRef.current = value.trim();
    onKeyChange(value.trim());
    setSaved(true);
    setDirty(false);
    setTimeout(() => setSaved(false), 2000);
  }

  const hasKey = value.trim().length > 0;

  return (
    <div className="flex items-center gap-3">
      <div className="w-32 flex-shrink-0">
        <div className="text-sm text-zinc-400">{label}</div>
        <div className="text-[10px] text-zinc-600">{description}</div>
      </div>
      <div className="relative flex-1">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && hasKey && handleSave()}
          placeholder={placeholder}
          className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs"
        >
          {visible ? "숨기기" : "보기"}
        </button>
      </div>
      <button
        onClick={handleSave}
        disabled={!hasKey || (!dirty && savedRef.current === value.trim())}
        className={`px-4 py-2 text-sm rounded-lg transition-all whitespace-nowrap ${
          saved
            ? "bg-green-600 text-white"
            : hasKey && dirty
              ? "bg-purple-600 hover:bg-purple-500 text-white"
              : "bg-zinc-700 text-zinc-500 cursor-not-allowed"
        }`}
      >
        {saved ? "✓ 저장됨" : "저장"}
      </button>
    </div>
  );
}

export default function ApiKeyInput({
  onGeminiKeyChange,
  onKieKeyChange,
}: {
  onGeminiKeyChange: (key: string) => void;
  onKieKeyChange: (key: string) => void;
}) {
  return (
    <div className="space-y-3 p-4 bg-zinc-900 rounded-xl border border-zinc-800">
      <KeyRow
        label="Gemini API Key"
        storageKey="gemini-api-key"
        placeholder="AIzaSy..."
        description="대본 분석 + 이미지"
        onKeyChange={onGeminiKeyChange}
      />
      <KeyRow
        label="kie.ai API Key"
        storageKey="kie-api-key"
        placeholder="kie-..."
        description="영상 생성 (Grok)"
        onKeyChange={onKieKeyChange}
      />
    </div>
  );
}
