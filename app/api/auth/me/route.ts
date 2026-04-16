import { NextResponse } from "next/server";
import { bkend } from "@/lib/bkend";

export async function GET(): Promise<Response> {
  const user = await bkend.me();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "authentication required" } },
      { status: 401 },
    );
  }
  return NextResponse.json({ data: user });
}
