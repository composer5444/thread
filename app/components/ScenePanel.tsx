"use client";

import { Scene, Character } from "../lib/types";

export default function ScenePanel({
  scenes,
  characters,
  onGenerateAllScenes,
  onGenerateScene,
  generatingSceneId,
  generatingAll,
}: {
  scenes: Scene[];
  characters: Character[];
  onGenerateAllScenes: () => void;
  onGenerateScene: (sceneId: string) => void;
  generatingSceneId: string | null;
  generatingAll: boolean;
}) {
  const charMap = Object.fromEntries(characters.map((c) => [c.id, c]));
  const allGenerated = scenes.every((s) => s.imageUrl);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">🎬 씬 목록</h2>
        <button
          onClick={onGenerateAllScenes}
          disabled={generatingAll}
          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 flex items-center gap-2"
        >
          {generatingAll ? (
            <>
              <span className="animate-spin">⏳</span>
              생성 중...
            </>
          ) : (
            "🖼️ 전체 씬 이미지 생성"
          )}
        </button>
      </div>

      <div className="space-y-3">
        {scenes.map((scene) => (
          <SceneCard
            key={scene.id}
            scene={scene}
            charMap={charMap}
            onGenerate={() => onGenerateScene(scene.id)}
            generating={generatingSceneId === scene.id || (generatingAll && !scene.imageUrl)}
          />
        ))}
      </div>

      {allGenerated && (
        <div className="text-center text-sm text-green-400 py-2">
          ✅ 모든 씬 이미지가 생성되었습니다
        </div>
      )}
    </div>
  );
}

function SceneCard({
  scene,
  charMap,
  onGenerate,
  generating,
}: {
  scene: Scene;
  charMap: Record<string, Character>;
  onGenerate: () => void;
  generating: boolean;
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex gap-4">
      {/* Scene image */}
      <div className="w-32 h-44 flex-shrink-0 bg-zinc-800 rounded-lg overflow-hidden flex items-center justify-center">
        {generating ? (
          <div className="flex flex-col items-center gap-1 text-zinc-400">
            <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-[10px]">생성 중</span>
          </div>
        ) : scene.imageUrl ? (
          <img src={scene.imageUrl} alt={`Scene ${scene.sceneNumber}`} className="w-full h-full object-cover" />
        ) : (
          <span className="text-zinc-600 text-2xl">🎞️</span>
        )}
      </div>

      {/* Scene info */}
      <div className="flex-1 space-y-2 min-w-0">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-white">
            씬 {scene.sceneNumber}
          </h3>
          <span className="text-xs text-zinc-500">{scene.cameraAngle} · {scene.emotion}</span>
        </div>
        <p className="text-sm text-zinc-300">{scene.dialogue}</p>
        <div className="flex flex-wrap gap-1">
          {scene.characters.map((charId) => (
            <span key={charId} className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-full">
              {charMap[charId]?.name || charId}
            </span>
          ))}
        </div>
        {!scene.imageUrl && (
          <button
            onClick={onGenerate}
            disabled={generating}
            className="text-xs px-3 py-1 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            이미지 생성
          </button>
        )}
      </div>
    </div>
  );
}
