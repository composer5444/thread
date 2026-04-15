import { NextRequest, NextResponse } from "next/server";
import { generateContent, GenerateParams } from "@/app/lib/threads-gemini";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const apiKey = body.apiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY 필요" }, { status: 400 });
    }

    const params: GenerateParams = {
      contentType: body.contentType || "insight",
      targetAudience: body.targetAudience || "일반",
      emotion: body.emotion || "professional",
      hookingPoint: body.hookingPoint || "counter",
      charCount: body.charCount || 300,
      topic: body.topic || "",
      profileContext: body.profileContext,
    };

    const text = await generateContent(apiKey, params);
    return NextResponse.json({ text });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
