"use client";

import { VideoStyle } from "../lib/types";

export default function StyleSelector({
  style,
  onStyleChange,
}: {
  style: VideoStyle;
  onStyleChange: (style: VideoStyle) => void;
}) {
  return (
    <div className="flex gap-3">
      <button
        onClick={() => onStyleChange("animation")}
        className={`flex-1 py-3 px-4 rounded-xl border-2 transition-all text-sm font-medium ${
          style === "animation"
            ? "border-purple-500 bg-purple-500/20 text-purple-300"
            : "border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-zinc-600"
        }`}
      >
        🎨 애니메이션
      </button>
      <button
        onClick={() => onStyleChange("realistic")}
        className={`flex-1 py-3 px-4 rounded-xl border-2 transition-all text-sm font-medium ${
          style === "realistic"
            ? "border-blue-500 bg-blue-500/20 text-blue-300"
            : "border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-zinc-600"
        }`}
      >
        📸 실사
      </button>
    </div>
  );
}
