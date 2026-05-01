import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const runtime = "nodejs";
export const maxDuration = 300;

const execFileP = promisify(execFile);

type UrlEntry = {
  rank: number;
  title: string;
  url: string;
  author: string;
  preview: string;
};

type Morpheme = { morpheme: string; count: number; pos: string; rank: number };

type PipelineResult = {
  status: "ok" | "failed";
  keyword: string;
  run_dir: string;
  decision: "APPROVE" | "NO_GO";
  draft?: {
    title: string;
    markdown: string;
    wordCount: number;
    h2Count: number;
  };
  reviews: {
    medical_law: { passed: boolean; violation_count: number; violations: unknown[] };
    seo_qa: { passed: boolean; score: number; fix_suggestions: string[] };
    readability_trust: { passed: boolean; overall_score: number; scores: Record<string, number> };
  };
  editor_commentary?: string;
  metrics: {
    urls_found: number;
    parsed_posts: number;
    common_subtopics: number;
    qualifying_morphemes: number;
  };
  error?: string;
};

async function runScript(script: string, args: string[]) {
  const scriptPath = resolve(process.cwd(), "scripts", script);
  const { stdout, stderr } = await execFileP("node", [scriptPath, ...args], {
    maxBuffer: 10 * 1024 * 1024,
  });
  return { stdout: stdout.toString(), stderr: stderr.toString() };
}

export async function POST(req: NextRequest) {
  const started = Date.now();

  try {
    const body = await req.json();
    const keyword: string = (body.keyword || "").trim();
    const apiKey: string = body.apiKey || process.env.ANTHROPIC_API_KEY || "";

    if (!keyword) {
      return NextResponse.json({ error: "keyword is required" }, { status: 400 });
    }
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY required (in env or request body)" },
        { status: 400 }
      );
    }

    const anthropic = new Anthropic({ apiKey });

    const runId = new Date().toISOString().replace(/[:.]/g, "-");
    const runDir = resolve(process.cwd(), ".bkit/runtime/hospital-blog", `run-${runId}`);
    await mkdir(runDir, { recursive: true });

    // ─── Phase 1: Scrape ─────────────────────────────────────────────
    const urlsPath = join(runDir, "urls.json");
    try {
      await runScript("naver-scrape.mjs", [keyword, urlsPath]);
    } catch (e) {
      return NextResponse.json<PipelineResult>(
        {
          status: "failed",
          keyword,
          run_dir: runDir,
          decision: "NO_GO",
          reviews: emptyReviews(),
          metrics: emptyMetrics(),
          error: `scrape failed: ${(e as Error).message}`,
        },
        { status: 500 }
      );
    }

    const urls: UrlEntry[] = JSON.parse(await readFile(urlsPath, "utf-8"));

    // ─── Phase 2: Parse ──────────────────────────────────────────────
    const parsedPosts: string[] = [];
    for (const entry of urls) {
      const mdPath = join(runDir, `${entry.rank}.md`);
      try {
        await runScript("parse-blog.mjs", [entry.url, mdPath]);
        parsedPosts.push(await readFile(mdPath, "utf-8"));
      } catch {
        // Skip failed posts
      }
    }

    if (parsedPosts.length < 2) {
      return NextResponse.json<PipelineResult>(
        {
          status: "failed",
          keyword,
          run_dir: runDir,
          decision: "NO_GO",
          reviews: emptyReviews(),
          metrics: emptyMetrics(),
          error: `only ${parsedPosts.length} of 5 posts parsable`,
        },
        { status: 500 }
      );
    }

    // ─── Phase 3 (parallel): Subtopic clustering + morpheme analysis ─
    const corpusPath = join(runDir, "_corpus.txt");
    await writeFile(corpusPath, parsedPosts.join("\n\n---\n\n"), "utf-8");

    const morphPath = join(runDir, "seo-morphemes.json");
    const subtopicsPath = join(runDir, "subtopics.json");

    const [, subtopicsResult] = await Promise.all([
      runScript("korean-morpheme.mjs", [corpusPath, morphPath]),
      extractSubtopics(anthropic, parsedPosts, subtopicsPath),
    ]);

    const morphData = JSON.parse(await readFile(morphPath, "utf-8"));
    const topMorphemes: Morpheme[] = (morphData.qualifying_morphemes || []).slice(0, 20);
    const subtopics = subtopicsResult;

    // ─── Phase 4: Draft ──────────────────────────────────────────────
    const draftPath = join(runDir, "draft.md");
    const draft = await writeDraft(anthropic, keyword, subtopics, topMorphemes, draftPath);

    // ─── Phase 5 (parallel): 3 reviews ───────────────────────────────
    const [medicalLaw, seoQa, readabilityTrust] = await Promise.all([
      auditMedicalLaw(anthropic, draft.markdown),
      auditSeoQa(anthropic, draft.markdown, topMorphemes, subtopics),
      auditReadabilityTrust(anthropic, draft.markdown),
    ]);

    await Promise.all([
      writeFile(join(runDir, "medical-law-audit.json"), JSON.stringify(medicalLaw, null, 2)),
      writeFile(join(runDir, "seo-qa.json"), JSON.stringify(seoQa, null, 2)),
      writeFile(join(runDir, "readability-trust.json"), JSON.stringify(readabilityTrust, null, 2)),
    ]);

    // ─── Phase 6: Editorial decision ─────────────────────────────────
    const allPassed =
      medicalLaw.passed && seoQa.passed && readabilityTrust.passed;

    let editorCommentary = "";
    let decision: "APPROVE" | "NO_GO" = allPassed ? "APPROVE" : "NO_GO";

    if (allPassed) {
      editorCommentary = await editorialCommentary(
        anthropic,
        draft.markdown,
        { medicalLaw, seoQa, readabilityTrust }
      );
    } else {
      editorCommentary = `검수 단계에서 다음 문제가 발견되었습니다:\n\n` +
        (!medicalLaw.passed ? `- 의료법 위반 ${medicalLaw.violation_count}건\n` : "") +
        (!seoQa.passed ? `- SEO score ${seoQa.score}/100\n` : "") +
        (!readabilityTrust.passed
          ? `- Readability/Trust ${readabilityTrust.overall_score}/100\n`
          : "");
    }

    const finalReport = {
      keyword,
      decision,
      runtime_seconds: Math.round((Date.now() - started) / 1000),
      draft_path: draftPath,
      editor_commentary: editorCommentary,
      scores: {
        medical_law_passed: medicalLaw.passed,
        seo_qa: seoQa.score,
        readability_trust: readabilityTrust.overall_score,
      },
    };
    await writeFile(
      join(runDir, "final-report.md"),
      formatFinalReport(finalReport),
      "utf-8"
    );

    return NextResponse.json<PipelineResult>({
      status: "ok",
      keyword,
      run_dir: runDir,
      decision,
      draft: {
        title: draft.title,
        markdown: draft.markdown,
        wordCount: draft.markdown.replace(/\s+/g, "").length,
        h2Count: (draft.markdown.match(/^## /gm) || []).length,
      },
      reviews: { medical_law: medicalLaw, seo_qa: seoQa, readability_trust: readabilityTrust },
      editor_commentary: editorCommentary,
      metrics: {
        urls_found: urls.length,
        parsed_posts: parsedPosts.length,
        common_subtopics: (subtopics.common || []).length,
        qualifying_morphemes: topMorphemes.length,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message, stack: (e as Error).stack },
      { status: 500 }
    );
  }
}

// ─── Helper functions (call Claude) ────────────────────────────────────

async function callClaude(client: Anthropic, system: string, user: string, json = true) {
  const resp = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 4096,
    system,
    messages: [{ role: "user", content: user }],
  });
  const text = resp.content
    .filter((c): c is Anthropic.TextBlock => c.type === "text")
    .map((c) => c.text)
    .join("");
  if (!json) return text;
  const match = text.match(/```json\n?([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  if (!match) throw new Error("no JSON in response: " + text.slice(0, 200));
  return JSON.parse(match[1]);
}

async function extractSubtopics(client: Anthropic, posts: string[], outPath: string) {
  const system = `You are a content taxonomy specialist for Korean hospital marketing blogs. Extract and cluster subtopics across the provided competitor posts. Return JSON only.`;
  const user = `Analyze these ${posts.length} Korean hospital blog posts. Extract every H2/H3 heading, normalize, and cluster similar subtopics.

Return JSON:
{
  "total_posts_analyzed": N,
  "common": [ { "topic": "...", "occurrences": N, "variants": [...], "suggested_h2": "..." } ],
  "similar": [ { "cluster": "...", "occurrences": N, "members": [...] } ],
  "unique": [ { "topic": "...", "source_rank": N } ]
}

A subtopic appearing in 3+ posts is "common". Sort common by occurrences desc.

Posts:

${posts.map((p, i) => `=== POST ${i + 1} ===\n${p.slice(0, 3000)}`).join("\n\n")}`;

  const result = await callClaude(client, system, user);
  await writeFile(outPath, JSON.stringify(result, null, 2), "utf-8");
  return result;
}

async function writeDraft(
  client: Anthropic,
  keyword: string,
  subtopics: { common?: { suggested_h2?: string; topic: string }[] },
  morphemes: Morpheme[],
  outPath: string
) {
  const system = `You are a senior Korean hospital marketing copywriter. Write in Korean. Strictly avoid 의료법 제56조 violations (no 최고/최상/유일/100%/보장/부작용없음/비교광고/치료효과보장). Use 존댓말 consistently. Target 50 char sentences, 2~4 sentence paragraphs.`;

  const user = `키워드: "${keyword}"

공통 소주제 (H2 후보, 등장 빈도 순):
${(subtopics.common || [])
  .slice(0, 7)
  .map((s, i) => `${i + 1}. ${s.suggested_h2 || s.topic}`)
  .join("\n")}

상위 SEO 형태소 (이 20개를 자연스럽게 본문에 녹여주세요, 각 1~2% 밀도):
${morphemes.map((m) => `${m.morpheme}(${m.count})`).join(", ")}

요구사항:
- 제목: 25~40자, 키워드 포함, 자연스러운 문장
- 첫 문단: 140~170자, 독자 공감 후킹
- H2 3~7개, 위 공통 소주제 활용
- 상위 20 형태소 중 15개 이상 자연 포함
- 의료법 준수 (절대 금지어 사용 금지)
- 결론은 부드러운 상담 유도 CTA

전체 마크다운 블로그 초안을 작성하세요. 다른 설명 없이 마크다운만 출력.`;

  const markdown = await callClaude(client, system, user, false);
  const cleaned = markdown.replace(/^```(?:markdown)?\n?/, "").replace(/```$/, "").trim();
  await writeFile(outPath, cleaned, "utf-8");

  const titleMatch = cleaned.match(/^#\s+(.+)$/m);
  return {
    title: titleMatch ? titleMatch[1].trim() : keyword,
    markdown: cleaned,
  };
}

async function auditMedicalLaw(client: Anthropic, draft: string) {
  const system = `You are a Korean medical advertising law compliance auditor. Strict enforcement of 의료법 제56조. Return JSON only.`;
  const user = `다음 블로그 초안을 6개 카테고리로 감사하세요:
A. 절대 금지어 (최고/최상/유일/완벽/100%/보장/부작용없음 등)
B. 비교광고 (타 병원 대비 우월 주장)
C. 환자 유인 (할인/이벤트/사은품/무료)
D. 치료효과 보장 (반드시/완치/재발없음)
E. 체험담/Before-After (동의 미표기)
F. 전문의/학력 과대

JSON만 반환:
{
  "passed": boolean,
  "violation_count": N,
  "violations": [
    { "category": "A", "offending_text": "...", "law_reference": "...", "severity": "critical", "suggested_fix": "..." }
  ]
}

passed는 violation_count==0 일 때만 true.

초안:
${draft}`;

  return await callClaude(client, system, user);
}

async function auditSeoQa(
  client: Anthropic,
  draft: string,
  morphemes: Morpheme[],
  subtopics: { common?: unknown[] }
) {
  const system = `You are an SEO structure analyst for Korean blog content. Return JSON only.`;
  const user = `초안 SEO 구조 검사:
- H1 1개, H2 3~7개, 제목 25~40자, 첫 문단 140~170자
- 상위 20 형태소 중 15개 이상 포함
- 공통 소주제 3개 이상 H2 반영
- 키워드 밀도 3% 미만

상위 20 형태소: ${morphemes.map((m) => m.morpheme).join(", ")}
공통 소주제 개수: ${(subtopics.common || []).length}

JSON 반환:
{ "passed": boolean, "score": 0-100, "checks": {...}, "fix_suggestions": [...] }
passed는 score>=70 일 때만 true.

초안:
${draft}`;

  return await callClaude(client, system, user);
}

async function auditReadabilityTrust(client: Anthropic, draft: string) {
  const system = `You are a reader-experience analyst for Korean medical content. Evaluate from a patient-reader's perspective. Return JSON only.`;
  const user = `4차원 점수 (0-100):
1. 가독성 — 문장 길이, 전문용어 설명, 능동태
2. 카피라이팅 — 후킹, 공감, 구체성, CTA 자연스러움
3. 신뢰감 — 과장 부재, 근거, 투명성, 겸손
4. 일관성 — 존댓말, 톤, 화자

JSON:
{
  "passed": boolean,
  "overall_score": 0-100,
  "scores": { "readability": N, "copywriting": N, "trust": N, "consistency": N },
  "strengths": [...],
  "weaknesses": [...],
  "patient_perspective_notes": "..."
}

passed는 overall_score>=75 AND 모든 차원>=65 일 때만 true.

초안:
${draft}`;

  return await callClaude(client, system, user);
}

async function editorialCommentary(
  client: Anthropic,
  draft: string,
  reviews: {
    medicalLaw: { passed: boolean; violation_count: number };
    seoQa: { passed: boolean; score: number };
    readabilityTrust: { passed: boolean; overall_score: number };
  }
) {
  const system = `You are a senior editor-in-chief for a hospital marketing team. Write 2~3 paragraphs in Korean, first-person, as if explaining the final decision to the marketing team lead over coffee. Be insightful, specific, not bureaucratic.`;
  const user = `검수 결과:
- 의료법: ${reviews.medicalLaw.passed ? "통과" : `실패(${reviews.medicalLaw.violation_count}건)`}
- SEO: ${reviews.seoQa.score}/100
- 가독성/신뢰감: ${reviews.readabilityTrust.overall_score}/100

이 초안에 대한 편집장의 최종 코멘터리를 작성하세요. 2~3문단. 초안에서 무엇이 잘 되었는지, 걱정스러운 부분은 무엇인지, 왜 이 결정을 내렸는지.

초안:
${draft}`;

  return await callClaude(client, system, user, false);
}

function formatFinalReport(r: {
  keyword: string;
  decision: string;
  runtime_seconds: number;
  draft_path: string;
  editor_commentary: string;
  scores: { medical_law_passed: boolean; seo_qa: number; readability_trust: number };
}) {
  return `# Hospital Blog — Final Report

**Keyword**: ${r.keyword}
**Decision**: ${r.decision}
**Runtime**: ${r.runtime_seconds}s
**Draft**: ${r.draft_path}

## Scores

| Review | Result |
|--------|--------|
| Medical Law Audit | ${r.scores.medical_law_passed ? "PASS" : "FAIL"} |
| SEO QA | ${r.scores.seo_qa}/100 |
| Readability + Trust | ${r.scores.readability_trust}/100 |

## Editorial Commentary

${r.editor_commentary}

— Editor-in-Chief, ${new Date().toISOString()}
`;
}

function emptyReviews() {
  return {
    medical_law: { passed: false, violation_count: 0, violations: [] },
    seo_qa: { passed: false, score: 0, fix_suggestions: [] },
    readability_trust: { passed: false, overall_score: 0, scores: {} },
  };
}

function emptyMetrics() {
  return {
    urls_found: 0,
    parsed_posts: 0,
    common_subtopics: 0,
    qualifying_morphemes: 0,
  };
}
