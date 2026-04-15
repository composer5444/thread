"use client";

import { useState } from "react";
import JSZip from "jszip";
import { Scene, Character } from "../lib/types";
import { generateSRT } from "../lib/srt";

export default function DownloadAll({
  title,
  scenes,
  characters,
  secondsPerScene,
}: {
  title: string;
  scenes: Scene[];
  characters: Character[];
  secondsPerScene: number;
}) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState("");

  const hasImages = scenes.some((s) => s.imageUrl);
  const hasAudio = scenes.some((s) => s.audioUrl);
  const hasVideo = scenes.some((s) => s.videoUrl);
  const hasAnything = hasImages || hasAudio || hasVideo;

  async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function urlToBlob(url: string): Promise<Blob> {
    if (url.startsWith("data:")) {
      return dataUrlToBlob(url);
    }
    const res = await fetch(url);
    return res.blob();
  }

  function getExtFromDataUrl(dataUrl: string): string {
    const match = dataUrl.match(/data:([^;]+)/);
    if (!match) return "bin";
    const mime = match[1];
    const map: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "audio/wav": "wav",
      "audio/mpeg": "mp3",
      "video/mp4": "mp4",
      "video/webm": "webm",
    };
    return map[mime] || mime.split("/")[1] || "bin";
  }

  async function handleDownload() {
    setDownloading(true);
    const zip = new JSZip();
    const folderName = title || "shortform";

    try {
      // 1. SRT subtitle
      setProgress("자막 생성 중...");
      const srt = generateSRT(scenes, secondsPerScene);
      zip.file(`${folderName}/subtitles.srt`, srt);

      // 2. Character images
      for (const char of characters) {
        if (char.imageUrl) {
          setProgress(`캐릭터 이미지: ${char.name}...`);
          const ext = getExtFromDataUrl(char.imageUrl);
          const blob = await urlToBlob(char.imageUrl);
          zip.file(`${folderName}/characters/${char.id}_${char.name}.${ext}`, blob);
        }
      }

      // 3. Scene images
      for (const scene of scenes) {
        if (scene.imageUrl) {
          setProgress(`씬 ${scene.sceneNumber} 이미지...`);
          const ext = getExtFromDataUrl(scene.imageUrl);
          const blob = await urlToBlob(scene.imageUrl);
          zip.file(`${folderName}/images/scene_${String(scene.sceneNumber).padStart(2, "0")}.${ext}`, blob);
        }
      }

      // 4. TTS audio
      for (const scene of scenes) {
        if (scene.audioUrl) {
          setProgress(`씬 ${scene.sceneNumber} 음성...`);
          const ext = getExtFromDataUrl(scene.audioUrl);
          const blob = await urlToBlob(scene.audioUrl);
          zip.file(`${folderName}/audio/scene_${String(scene.sceneNumber).padStart(2, "0")}.${ext}`, blob);
        }
      }

      // 5. Videos
      for (const scene of scenes) {
        if (scene.videoUrl) {
          setProgress(`씬 ${scene.sceneNumber} 영상...`);
          const blob = await urlToBlob(scene.videoUrl);
          const ext = scene.videoUrl.startsWith("data:") ? getExtFromDataUrl(scene.videoUrl) : "mp4";
          zip.file(`${folderName}/videos/scene_${String(scene.sceneNumber).padStart(2, "0")}.${ext}`, blob);
        }
      }

      // 6. Script text
      const scriptText = scenes
        .map((s) => `[씬 ${s.sceneNumber}] ${s.dialogue}`)
        .join("\n\n");
      zip.file(`${folderName}/script.txt`, scriptText);

      // Generate zip
      setProgress("ZIP 파일 생성 중...");
      const blob = await zip.generateAsync({ type: "blob" });

      // Download
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${folderName}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("다운로드 실패: " + (err instanceof Error ? err.message : ""));
    } finally {
      setDownloading(false);
      setProgress("");
    }
  }

  // SRT preview/download only
  function handleDownloadSRT() {
    const srt = generateSRT(scenes, secondsPerScene);
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title || "shortform"}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-medium text-white">📦 다운로드</h3>

      <div className="flex gap-2">
        {/* SRT only */}
        <button
          onClick={handleDownloadSRT}
          disabled={scenes.length === 0}
          className="flex-1 py-2.5 bg-zinc-700 hover:bg-zinc-600 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
        >
          📝 자막 (SRT) 다운로드
        </button>

        {/* All-in-one ZIP */}
        <button
          onClick={handleDownload}
          disabled={!hasAnything || downloading}
          className="flex-1 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50"
        >
          {downloading ? `⏳ ${progress}` : "📦 전체 ZIP 다운로드"}
        </button>
      </div>

      {/* Summary */}
      <div className="flex flex-wrap gap-2 text-xs text-zinc-500">
        <span>포함: </span>
        <span className={hasImages ? "text-green-400" : "text-zinc-600"}>
          이미지 {scenes.filter((s) => s.imageUrl).length}개
        </span>
        <span className={hasAudio ? "text-green-400" : "text-zinc-600"}>
          음성 {scenes.filter((s) => s.audioUrl).length}개
        </span>
        <span className={hasVideo ? "text-green-400" : "text-zinc-600"}>
          영상 {scenes.filter((s) => s.videoUrl).length}개
        </span>
        <span className="text-green-400">자막 SRT</span>
        <span className="text-green-400">대본 TXT</span>
      </div>
    </div>
  );
}
