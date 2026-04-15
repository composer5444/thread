import path from "path";

// Singleton TTS engine (loaded once, reused)
let ttsEngine: unknown = null;
let ttsLoading: Promise<unknown> | null = null;

async function getEngine() {
  if (ttsEngine) return ttsEngine;
  if (ttsLoading) return ttsLoading;

  ttsLoading = (async () => {
    const helper = await import("./tts-helper.mjs");
    const onnxDir = path.join(process.cwd(), "assets", "onnx");
    const engine = await helper.loadTextToSpeech(onnxDir, false);
    ttsEngine = engine;
    return engine;
  })();

  return ttsLoading;
}

export async function generateTTS(
  text: string,
  voice: string,
  speed: number,
  lang: string
): Promise<Buffer> {
  const helper = await import("./tts-helper.mjs");
  const engine = (await getEngine()) as {
    sampleRate: number;
    call: (
      text: string,
      lang: string,
      style: unknown,
      totalStep: number,
      speed: number
    ) => Promise<{ wav: number[]; duration: number[] }>;
  };

  const voiceStylePath = path.join(
    process.cwd(),
    "assets",
    "voice_styles",
    `${voice}.json`
  );
  const style = helper.loadVoiceStyle([voiceStylePath]);

  const { wav } = await engine.call(text, lang, style, 5, speed);

  // Convert to WAV buffer
  const wavBuffer = createWavBuffer(wav, engine.sampleRate);
  return wavBuffer;
}

function createWavBuffer(audioData: number[], sampleRate: number): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = audioData.length * (bitsPerSample / 8);

  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < audioData.length; i++) {
    const sample = Math.max(-1, Math.min(1, audioData[i]));
    const intSample = Math.floor(sample * 32767);
    buffer.writeInt16LE(intSample, 44 + i * 2);
  }

  return buffer;
}
