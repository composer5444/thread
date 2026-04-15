import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const taskId = request.nextUrl.searchParams.get("taskId");
  const kieApiKey = request.nextUrl.searchParams.get("apiKey");

  if (!taskId || !kieApiKey) {
    return NextResponse.json(
      { error: "taskId and apiKey are required" },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
      {
        headers: {
          Authorization: `Bearer ${kieApiKey}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`kie.ai status error: ${error}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Status check failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
