import { NextResponse } from "next/server";
import { z } from "zod";
import { bkend } from "@/lib/bkend";

const Body = z.object({ email: z.email() });

export async function POST(req: Request): Promise<Response> {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "invalid email", field: "email" } },
      { status: 400 },
    );
  }
  try {
    await bkend.requestMagicLink(parsed.data.email);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return NextResponse.json(
      { error: { code: "UPSTREAM_ERROR", message: (e as Error).message } },
      { status: 502 },
    );
  }
}
