import { NextRequest, NextResponse } from "next/server";
import { parseScript } from "../../lib/gemini";

export async function POST(request: NextRequest) {
  const { apiKey, script } = await request.json();

  if (!apiKey || !script) {
    return NextResponse.json({ error: "API key and script are required" }, { status: 400 });
  }

  try {
    const result = await parseScript(apiKey, script);
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to parse script";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
