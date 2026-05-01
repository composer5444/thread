"use client";

import { useState, useCallback } from "react";
import ApiKeyInput from "../components/ApiKeyInput";
import ScriptInput from "../components/ScriptInput";
import StyleSelector from "../components/StyleSelector";
import ModelSelector from "../components/ModelSelector";
import TTSSettingsPanel from "../components/TTSSettings";
import CharacterPanel from "../components/CharacterPanel";
import ScenePanel from "../components/ScenePanel";
import VideoGenerator from "../components/VideoGenerator";
import DownloadAll from "../components/DownloadAll";
import {
  Character,
  Scene,
  ParsedScript,
  VideoStyle,
  AppStep,
  TTSSettings,
  IMAGE_MODELS,
} from "../lib/types";
import { generateCharacterPrompt, generateImagePrompt } from "../lib/gemini";

export default function Home() {
  const [apiKey, setApiKey] = useState("");
  const [kieApiKey, setKieApiKey] = useState("");
  const [step, setStep] = useState<AppStep>("input");
  const [style, setStyle] = useState<VideoStyle>("animation");
  const [imageModelId, setImageModelId] = useState(IMAGE_MODELS[0].id);
  const [ttsSettings, setTtsSettings] = useState<TTSSettings>({
    voice: "M1",
    speed: 1.05,
    lang: "ko",
  });
  const [title, setTitle] = useState("");
  const [characters, setCharacters] = useState<Character[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(false);
  const [generatingCharId, setGeneratingCharId] = useState<string | null>(null);
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [generatingAllScenes, setGeneratingAllScenes] = useState(false);
  const [generatingTTS, setGeneratingTTS] = useState(false);
  const [globalStyleGuide, setGlobalStyleGuide] = useState("");

  const handleGeminiKeyChange = useCallback((key: string) => setApiKey(key), []);
  const handleKieKeyChange = useCallback((key: string) => setKieApiKey(key), []);

  // Step 1: Parse script (Gemini API)
  async function handleScriptSubmit(script: string) {
    if (!apiKey) {
      alert("Gemini API Key를 먼저 입력해주세요.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/parse-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, script }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to parse script");
      }

      const data: ParsedScript = await res.json();
      setTitle(data.title);
      setCharacters(data.characters);
      setScenes(data.scenes);

      const styleGuide =
        style === "animation"
          ? "Consistent anime art style throughout, same color palette, same line weight, same shading technique"
          : "Consistent photorealistic style throughout, same lighting conditions, same color grading, same lens characteristics";
      setGlobalStyleGuide(styleGuide);

      setStep("characters");
    } catch (err) {
      alert("대본 분석 실패: " + (err instanceof Error ? err.message : "알 수 없는 오류"));
    } finally {
      setLoading(false);
    }
  }

  // Step 2: Generate character image
  async function handleGenerateCharacterImage(characterId: string) {
    if (!apiKey) {
      alert("Gemini API Key를 먼저 입력해주세요.");
      return;
    }
    const character = characters.find((c) => c.id === characterId);
    if (!character) return;

    setGeneratingCharId(characterId);
    try {
      const prompt = await generateCharacterPrompt(character, style);
      const res = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, prompt, modelId: imageModelId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Image generation failed");
      }

      const { image } = await res.json();
      setCharacters((prev) =>
        prev.map((c) => (c.id === characterId ? { ...c, imageUrl: image } : c))
      );
    } catch (err) {
      alert("캐릭터 이미지 생성 실패: " + (err instanceof Error ? err.message : ""));
    } finally {
      setGeneratingCharId(null);
    }
  }

  function handleUpdateCharacter(id: string, updates: Partial<Character>) {
    setCharacters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  }

  // Step 3: Generate scene image
  async function handleGenerateSceneImage(sceneId: string) {
    if (!apiKey) {
      alert("Gemini API Key를 먼저 입력해주세요.");
      return;
    }
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;

    setGeneratingSceneId(sceneId);
    try {
      const charDescriptions: Record<string, string> = {};
      characters.forEach((c) => {
        charDescriptions[c.id] = c.description;
      });

      const prompt = await generateImagePrompt(
        apiKey,
        charDescriptions,
        scene,
        style,
        globalStyleGuide
      );

      const res = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, prompt, modelId: imageModelId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Scene image generation failed");
      }

      const { image } = await res.json();
      setScenes((prev) =>
        prev.map((s) => (s.id === sceneId ? { ...s, imageUrl: image } : s))
      );
    } catch (err) {
      alert("씬 이미지 생성 실패: " + (err instanceof Error ? err.message : ""));
    } finally {
      setGeneratingSceneId(null);
    }
  }

  async function handleGenerateAllScenes() {
    setGeneratingAllScenes(true);
    try {
      for (const scene of scenes) {
        if (scene.imageUrl) continue;
        await handleGenerateSceneImage(scene.id);
      }
    } finally {
      setGeneratingAllScenes(false);
    }
  }

  // TTS: Generate audio for all scenes
  async function handleGenerateAllTTS() {
    setGeneratingTTS(true);
    try {
      for (const scene of scenes) {
        if (scene.audioUrl) continue;
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: scene.dialogue,
            voice: ttsSettings.voice,
            speed: ttsSettings.speed,
            lang: ttsSettings.lang,
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "TTS generation failed");
        }

        const { audio } = await res.json();
        setScenes((prev) =>
          prev.map((s) => (s.id === scene.id ? { ...s, audioUrl: audio } : s))
        );
      }
    } catch (err) {
      alert("TTS 생성 실패: " + (err instanceof Error ? err.message : ""));
    } finally {
      setGeneratingTTS(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-950">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            🎬 ShortForm Studio
          </h1>
          {step !== "input" && (
            <div className="flex gap-1">
              {(["input", "characters", "scenes", "video"] as AppStep[]).map(
                (s) => (
                  <button
                    key={s}
                    onClick={() => setStep(s)}
                    className={`px-3 py-1 text-xs rounded-full transition-colors ${
                      step === s
                        ? "bg-purple-600 text-white"
                        : "bg-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {s === "input" && "대본"}
                    {s === "characters" && "캐릭터"}
                    {s === "scenes" && "씬"}
                    {s === "video" && "영상"}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* API Key */}
        <ApiKeyInput onGeminiKeyChange={handleGeminiKeyChange} onKieKeyChange={handleKieKeyChange} />

        {/* Style & Model & TTS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">영상 스타일</label>
            <StyleSelector style={style} onStyleChange={setStyle} />
          </div>
          <ModelSelector selectedModelId={imageModelId} onModelChange={setImageModelId} />
        </div>

        {/* TTS Settings */}
        <TTSSettingsPanel settings={ttsSettings} onChange={setTtsSettings} />

        {/* Step: Input */}
        {step === "input" && (
          <ScriptInput onSubmit={handleScriptSubmit} loading={loading} />
        )}

        {/* Step: Characters */}
        {step === "characters" && (
          <div className="space-y-4">
            <CharacterPanel
              characters={characters}
              style={style}
              onUpdateCharacter={handleUpdateCharacter}
              onGenerateImage={handleGenerateCharacterImage}
              generatingId={generatingCharId}
            />
            <button
              onClick={() => setStep("scenes")}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-medium rounded-xl transition-all"
            >
              다음: 씬 이미지 생성 →
            </button>
          </div>
        )}

        {/* Step: Scenes */}
        {step === "scenes" && (
          <div className="space-y-4">
            <ScenePanel
              scenes={scenes}
              characters={characters}
              onGenerateAllScenes={handleGenerateAllScenes}
              onGenerateScene={handleGenerateSceneImage}
              generatingSceneId={generatingSceneId}
              generatingAll={generatingAllScenes}
            />

            {/* TTS Generation */}
            <button
              onClick={handleGenerateAllTTS}
              disabled={generatingTTS || scenes.length === 0}
              className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {generatingTTS ? (
                <>
                  <span className="animate-spin">⏳</span>
                  TTS 음성 생성 중...
                </>
              ) : (
                <>🎙️ 전체 씬 음성 생성 ({scenes.filter((s) => s.audioUrl).length}/{scenes.length})</>
              )}
            </button>

            {/* Scene audio preview */}
            {scenes.some((s) => s.audioUrl) && (
              <div className="space-y-2">
                <h3 className="text-sm text-zinc-400">음성 미리듣기</h3>
                {scenes.filter((s) => s.audioUrl).map((s) => (
                  <div key={s.id} className="flex items-center gap-3 bg-zinc-900 rounded-lg p-2">
                    <span className="text-xs text-zinc-500 w-12">씬 {s.sceneNumber}</span>
                    <audio src={s.audioUrl} controls className="h-8 flex-1" />
                  </div>
                ))}
              </div>
            )}

            {scenes.some((s) => s.imageUrl) && (
              <button
                onClick={() => setStep("video")}
                className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all"
              >
                다음: 영상화하기 🎬
              </button>
            )}
          </div>
        )}

        {/* Step: Video */}
        {step === "video" && (
          <>
            <VideoGenerator scenes={scenes} title={title} kieApiKey={kieApiKey} />
            <DownloadAll
              title={title}
              scenes={scenes}
              characters={characters}
              secondsPerScene={3}
            />
          </>
        )}
      </main>
    </div>
  );
}
