import { Scene } from "./types";

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad3(ms)}`;
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function pad3(n: number): string {
  return n.toString().padStart(3, "0");
}

/**
 * Generate SRT content from scenes.
 * Each sentence in each scene's dialogue becomes its own subtitle entry.
 * Duration per scene defaults to `secondsPerScene` unless audio duration is known.
 */
export function generateSRT(
  scenes: Scene[],
  secondsPerScene: number = 3
): string {
  const lines: string[] = [];
  let index = 1;
  let currentTime = 0;

  for (const scene of scenes) {
    const dialogue = scene.dialogue.trim();
    if (!dialogue) {
      currentTime += secondsPerScene;
      continue;
    }

    // Split dialogue into sentences (by . ! ? or Korean sentence enders)
    const sentences = dialogue
      .split(/(?<=[.!?。])\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (sentences.length === 0) {
      currentTime += secondsPerScene;
      continue;
    }

    const timePerSentence = secondsPerScene / sentences.length;

    for (const sentence of sentences) {
      const start = currentTime;
      const end = currentTime + timePerSentence;

      lines.push(`${index}`);
      lines.push(`${formatTime(start)} --> ${formatTime(end)}`);
      lines.push(sentence);
      lines.push("");

      index++;
      currentTime = end;
    }
  }

  return lines.join("\n");
}
