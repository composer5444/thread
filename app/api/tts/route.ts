import { NextRequest, NextResponse } from "next/server";
import { generateTTS } from "../../lib/tts";

export async function POST(request: NextRequest) {
  const { text, voice, speed, lang } = await request.json();

  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  try {
    const wavBuffer = await generateTTS(
      text,
      voice || "M1",
      speed || 1.05,
      lang || "ko"
    );

    const base64 = wavBuffer.toString("base64");
    return NextResponse.json({
      audio: `data:audio/wav;base64,${base64}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "TTS generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
