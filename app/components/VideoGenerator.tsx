"use client";

import { useState, useEffect, useCallback } from "react";
import { Scene } from "../lib/types";

export default function VideoGenerator({
  scenes,
  title,
  kieApiKey,
}: {
  scenes: Scene[];
  title: string;
  kieApiKey: string;
}) {
  const [duration, setDuration] = useState<"6" | "10">("6");
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(new Set());
  const [sceneVideos, setSceneVideos] = useState<Record<string, { taskId: string; status: string; videoUrl?: string }>>({});
  const [generatingAll, setGeneratingAll] = useState(false);

  const readyScenes = scenes.filter((s) => s.imageUrl);

  // Poll for video status
  const pollStatus = useCallback(async (sceneId: string, taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/video-status?taskId=${encodeURIComponent(taskId)}&apiKey=${encodeURIComponent(kieApiKey)}`
        );
        if (!res.ok) return;

        const data = await res.json();
        const status = data.data?.status || data.status;

        if (status === "success") {
          clearInterval(interval);
          const videoUrl = data.data?.resultJson || data.data?.results;
          setSceneVideos((prev) => ({
            ...prev,
            [sceneId]: { taskId, status: "success", videoUrl: typeof videoUrl === "string" ? videoUrl : JSON.stringify(videoUrl) },
          }));
          setGeneratingIds((prev) => {
            const next = new Set(prev);
            next.delete(sceneId);
            return next;
          });
        } else if (status === "fail") {
          clearInterval(interval);
          setSceneVideos((prev) => ({
            ...prev,
            [sceneId]: { taskId, status: "fail" },
          }));
          setGeneratingIds((prev) => {
            const next = new Set(prev);
            next.delete(sceneId);
            return next;
          });
        }
      } catch {
        // continue polling
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [kieApiKey]);

  // Generate video for a single scene
  async function handleGenerateScene(scene: Scene) {
    if (!kieApiKey) {
      alert("kie.ai API Key를 먼저 입력해주세요.");
      return;
    }
    if (!scene.imageUrl) return;

    setGeneratingIds((prev) => new Set(prev).add(scene.id));
    setSceneVideos((prev) => ({
      ...prev,
      [scene.id]: { taskId: "", status: "waiting" },
    }));

    try {
      const res = await fetch("/api/video-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kieApiKey,
          imageUrl: scene.imageUrl,
          prompt: `${scene.description}. ${scene.emotion} mood. Camera: ${scene.cameraAngle}.`,
          duration,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Video generation failed");
      }

      const data = await res.json();
      const taskId = data.data?.taskId || data.taskId || scene.id;

      setSceneVideos((prev) => ({
        ...prev,
        [scene.id]: { taskId, status: "waiting" },
      }));

      pollStatus(scene.id, taskId);
    } catch (err) {
      alert("영상 생성 실패: " + (err instanceof Error ? err.message : ""));
      setGeneratingIds((prev) => {
        const next = new Set(prev);
        next.delete(scene.id);
        return next;
      });
      setSceneVideos((prev) => ({
        ...prev,
        [scene.id]: { taskId: "", status: "fail" },
      }));
    }
  }

  // Generate all scenes
  async function handleGenerateAll() {
    setGeneratingAll(true);
    for (const scene of readyScenes) {
      if (sceneVideos[scene.id]?.status === "success") continue;
      await handleGenerateScene(scene);
    }
    setGeneratingAll(false);
  }

  const completedCount = Object.values(sceneVideos).filter((v) => v.status === "success").length;
  const waitingCount = generatingIds.size;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-white">🎬 영상 생성 (Grok via kie.ai)</h2>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-4">
        {/* Settings */}
        <div className="flex flex-wrap gap-4 items-center">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            영상 길이:
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as "6" | "10")}
              className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
            >
              <option value="6">6초</option>
              <option value="10">10초</option>
            </select>
          </label>
          {!kieApiKey && (
            <span className="text-xs text-red-400">kie.ai API Key를 입력해주세요</span>
          )}
        </div>

        {/* Generate all button */}
        <button
          onClick={handleGenerateAll}
          disabled={!kieApiKey || readyScenes.length === 0 || generatingAll}
          className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {generatingAll || waitingCount > 0
            ? `🎬 영상 생성 중... (${completedCount}/${readyScenes.length} 완료, ${waitingCount} 대기)`
            : `🎬 전체 씬 영상화 (${readyScenes.length}개 씬)`}
        </button>

        {/* Scene list */}
        <div className="space-y-3">
          {readyScenes.map((scene) => {
            const video = sceneVideos[scene.id];
            const isGenerating = generatingIds.has(scene.id);

            return (
              <div
                key={scene.id}
                className="bg-zinc-800 rounded-xl p-3 flex gap-3"
              >
                {/* Thumbnail */}
                <div className="w-24 h-36 flex-shrink-0 rounded-lg overflow-hidden bg-zinc-700">
                  <img
                    src={scene.imageUrl}
                    alt={`Scene ${scene.sceneNumber}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Info + controls */}
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">
                      씬 {scene.sceneNumber}
                    </span>
                    <StatusBadge status={video?.status} />
                  </div>
                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {scene.dialogue}
                  </p>

                  {/* Video result */}
                  {video?.status === "success" && video.videoUrl && (
                    <video
                      src={video.videoUrl}
                      controls
                      className="w-full rounded-lg max-h-40"
                    />
                  )}

                  {/* Generate button */}
                  {video?.status !== "success" && (
                    <button
                      onClick={() => handleGenerateScene(scene)}
                      disabled={isGenerating || !kieApiKey}
                      className="text-xs px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors disabled:opacity-50"
                    >
                      {isGenerating ? "생성 중..." : "🎬 영상 생성"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Download all */}
        {completedCount > 0 && (
          <div className="text-center text-sm text-green-400 py-2">
            ✅ {completedCount}개 씬 영상 생성 완료
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (!status || status === "idle") return null;

  const styles: Record<string, string> = {
    waiting: "bg-yellow-500/20 text-yellow-400",
    success: "bg-green-500/20 text-green-400",
    fail: "bg-red-500/20 text-red-400",
  };

  const labels: Record<string, string> = {
    waiting: "⏳ 대기중",
    success: "✅ 완료",
    fail: "❌ 실패",
  };

  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${styles[status] || ""}`}>
      {labels[status] || status}
    </span>
  );
}
