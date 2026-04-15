import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");

interface Profile {
  id: string;
  name: string;
  industry: string;
  tone: string;
  keywords: string;
  description: string;
  createdAt: string;
}

async function readProfiles(): Promise<Profile[]> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const data = await fs.readFile(PROFILES_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function writeProfiles(profiles: Profile[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(PROFILES_FILE, JSON.stringify(profiles, null, 2));
}

export async function GET() {
  const profiles = await readProfiles();
  return NextResponse.json(profiles);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const profiles = await readProfiles();

  if (profiles.length >= 100) {
    return NextResponse.json({ error: "최대 100개까지 저장 가능" }, { status: 400 });
  }

  const profile: Profile = {
    id: Date.now().toString(36),
    name: body.name || "",
    industry: body.industry || "",
    tone: body.tone || "",
    keywords: body.keywords || "",
    description: body.description || "",
    createdAt: new Date().toISOString(),
  };

  profiles.push(profile);
  await writeProfiles(profiles);
  return NextResponse.json(profile);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id 필요" }, { status: 400 });

  let profiles = await readProfiles();
  profiles = profiles.filter((p) => p.id !== id);
  await writeProfiles(profiles);
  return NextResponse.json({ ok: true });
}
