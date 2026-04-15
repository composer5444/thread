"use client";

import { useRef } from "react";
import { Character, VideoStyle } from "../lib/types";

export default function CharacterPanel({
  characters,
  style,
  onUpdateCharacter,
  onGenerateImage,
  generatingId,
}: {
  characters: Character[];
  style: VideoStyle;
  onUpdateCharacter: (id: string, updates: Partial<Character>) => void;
  onGenerateImage: (characterId: string) => void;
  generatingId: string | null;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-white">🎭 등장인물</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {characters.map((char) => (
          <CharacterCard
            key={char.id}
            character={char}
            style={style}
            onUpdate={(updates) => onUpdateCharacter(char.id, updates)}
            onGenerateImage={() => onGenerateImage(char.id)}
            generating={generatingId === char.id}
          />
        ))}
      </div>
    </div>
  );
}

function CharacterCard({
  character,
  style,
  onUpdate,
  onGenerateImage,
  generating,
}: {
  character: Character;
  style: VideoStyle;
  onUpdate: (updates: Partial<Character>) => void;
  onGenerateImage: () => void;
  generating: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdate({ customImage: reader.result as string, imageUrl: reader.result as string });
    };
    reader.readAsDataURL(file);
  }

  const displayImage = character.customImage || character.imageUrl;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
      {/* Image area */}
      <div className="aspect-[3/4] bg-zinc-800 relative flex items-center justify-center">
        {generating ? (
          <div className="flex flex-col items-center gap-2 text-zinc-400">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs">이미지 생성 중...</span>
          </div>
        ) : displayImage ? (
          <img
            src={displayImage}
            alt={character.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="text-zinc-600 text-4xl">👤</div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-white text-sm">{character.name}</h3>
          <span className="text-xs text-zinc-500">{character.role}</span>
        </div>
        <p className="text-xs text-zinc-400 line-clamp-2">{character.description}</p>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onGenerateImage}
            disabled={generating}
            className="flex-1 py-1.5 text-xs bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            {style === "animation" ? "🎨" : "📸"} AI 생성
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-1.5 text-xs bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-colors"
          >
            📁 직접 업로드
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
