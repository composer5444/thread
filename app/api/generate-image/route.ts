import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "../../lib/gemini";

export async function POST(request: NextRequest) {
  const { apiKey, prompt, modelId } = await request.json();

  if (!apiKey || !prompt) {
    return NextResponse.json({ error: "API key and prompt are required" }, { status: 400 });
  }

  try {
    const imageDataUrl = await generateImage(apiKey, prompt, modelId);
    return NextResponse.json({ image: imageDataUrl });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate image";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
