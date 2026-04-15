"use client";

import { useState, useRef, useEffect } from "react";
import { IMAGE_MODELS } from "../lib/types";

export default function ModelSelector({
  selectedModelId,
  onModelChange,
}: {
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = IMAGE_MODELS.find((m) => m.id === selectedModelId) || IMAGE_MODELS[0];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <label className="block text-xs text-zinc-500 mb-1.5">이미지 모델</label>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white hover:border-zinc-600 transition-colors"
      >
        <span className="truncate">{selected.name}</span>
        <svg
          className={`w-4 h-4 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-xl overflow-hidden shadow-xl shadow-black/50">
          {IMAGE_MODELS.map((model) => (
            <button
              key={model.id}
              onClick={() => {
                onModelChange(model.id);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 flex items-center justify-between hover:bg-zinc-800 transition-colors ${
                model.id === selectedModelId ? "bg-zinc-800" : ""
              }`}
            >
              <div>
                <div className="text-sm text-white">{model.name}</div>
                <div className="text-xs text-zinc-500">{model.description}</div>
              </div>
              {model.id === selectedModelId && (
                <span className="text-purple-400 text-sm">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
