export interface Character {
  id: string;
  name: string;
  description: string;
  role: string;
  imageUrl?: string;
  customImage?: string; // user-uploaded image
}

export interface Scene {
  id: string;
  sceneNumber: number;
  dialogue: string;
  description: string;
  characters: string[];
  emotion: string;
  cameraAngle: string;
  imageUrl?: string;
  audioUrl?: string;
  videoUrl?: string;
  videoTaskId?: string;
  videoStatus?: "idle" | "waiting" | "success" | "fail";
}

export interface TTSSettings {
  voice: string;
  speed: number;
  lang: string;
}

export const TTS_VOICES = [
  { id: "M1", name: "남성 1", gender: "male" },
  { id: "M2", name: "남성 2", gender: "male" },
  { id: "M3", name: "남성 3", gender: "male" },
  { id: "M4", name: "남성 4", gender: "male" },
  { id: "M5", name: "남성 5", gender: "male" },
  { id: "F1", name: "여성 1", gender: "female" },
  { id: "F2", name: "여성 2", gender: "female" },
  { id: "F3", name: "여성 3", gender: "female" },
  { id: "F4", name: "여성 4", gender: "female" },
  { id: "F5", name: "여성 5", gender: "female" },
] as const;

export const TTS_LANGS = [
  { id: "ko", name: "한국어" },
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
  { id: "fr", name: "Français" },
  { id: "pt", name: "Português" },
] as const;

export interface ParsedScript {
  title: string;
  characters: Character[];
  scenes: Scene[];
}

export type VideoStyle = "animation" | "realistic";

export type AppStep = "input" | "characters" | "scenes" | "video";

export interface ImageModel {
  id: string;
  name: string;
  description: string;
}

export const IMAGE_MODELS: ImageModel[] = [
  { id: "gemini-2.5-flash-image", name: "Nano Banana (2.5 Stable)", description: "안정적인 기본 모델" },
  { id: "gemini-3.1-flash-image-preview", name: "Nano Banana (3.1 Flash)", description: "빠른 최신 모델" },
  { id: "nano-banana-pro-preview", name: "Nano Banana Pro", description: "고품질 프로 모델" },
  { id: "gemini-3-pro-image-preview", name: "Nano Banana (3.0 Pro)", description: "프로 이미지 생성" },
];
