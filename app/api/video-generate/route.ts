import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const { kieApiKey, imageUrl, prompt, duration } = await request.json();

  if (!kieApiKey || !imageUrl) {
    return NextResponse.json(
      { error: "kie.ai API key and image are required" },
      { status: 400 }
    );
  }

  try {
    const response = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${kieApiKey}`,
      },
      body: JSON.stringify({
        model: "grok-imagine/extend",
        input: {
          taskId: imageUrl,
          prompt: prompt || "Animate this scene with natural movement",
        },
        extend_times: duration === "10" ? "10" : "6",
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`kie.ai API error: ${error}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Video generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
