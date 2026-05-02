import { NextRequest, NextResponse } from "next/server";
import { postText, postImage, postVideo } from "@/app/lib/threads-api";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = body.userId || process.env.THREADS_USER_ID;
    const accessToken = body.accessToken || process.env.THREADS_ACCESS_TOKEN;

    if (!userId || !accessToken) {
      return NextResponse.json(
        { error: "THREADS_USER_ID, THREADS_ACCESS_TOKEN 필요" },
        { status: 400 }
      );
    }

    let result;
    if (body.imageUrl) {
      result = await postImage(userId, accessToken, body.text, body.imageUrl);
    } else if (body.videoUrl) {
      result = await postVideo(userId, accessToken, body.text, body.videoUrl);
    } else {
      result = await postText(userId, accessToken, body.text);
    }

    return NextResponse.json(result);
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
