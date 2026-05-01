# 병원 블로그 마케팅 자동화 시스템 — PDCA Plan (v2.1, 팀장 에이전트 포함)

> **Feature**: `hospital-blog-auto`
> **PDCA Phase**: Plan
> **Level**: Dynamic (Team Agents)
> **작성일**: 2026-04-16
> **개정일**: 2026-04-16 (v2 → v2.1 — 팀장(editor-in-chief) 서브에이전트 judgment-only로 복구)
> **작성자**: composer5444
> **Scope**: 키워드 입력 → 네이버 블로그 상위노출 분석 → SEO 형태소 추출 → 블로그 초안 자동 생성 → 팀장 최종 판단

---

## 📋 Executive Summary

| 항목 | 내용 |
|------|------|
| **Feature** | hospital-blog-auto |
| **시작일** | 2026-04-16 |
| **예상 기간** | 5~7일 (Dynamic 수준) |
| **목표** | 병원 마케팅팀이 키워드만 입력하면 네이버 상위노출 경쟁글 분석 + SEO 최적화 초안 + 팀장 판단까지 자동 수행 |
| **핵심 산출물** | 1) 9 서브에이전트 (worker 8 + judge 1) 2) 오케스트레이터 `/hospital-blog` 스킬 3) Next.js API 라우트 4) 결과 MD 파일 |
| **팀장 역할** | `editor-in-chief` judgment-only 서브에이전트 — 글 품질/카피라이팅/신뢰감 종합 평가 + GO/NO-GO |
| **의료법 검수** | `medical-law-auditor` 전담 서브에이전트 — 의료법 제56조 기반, 위반 1건이라도 자동 REVISE |
| **설계 준수** | Claude Code 공식 [Skills](https://code.claude.com/docs/en/skills) & [Sub-agents](https://code.claude.com/docs/en/sub-agents) 가이드 완전 준수 (nested subagent spawn 없음) |

### Value Delivered (4-Perspective)

| 관점 | 내용 |
|------|------|
| **Problem** | 병원 마케팅팀이 상위노출 글을 수동으로 분석하고 SEO 키워드를 찾는 데 글당 1~2시간 소요 |
| **Solution** | 네이버 블로그 상위 5개 자동 스크랩 → 소주제 클러스터링 → 10회 이상 반복 형태소 추출 → LLM 기반 초안 작성 |
| **Function UX Effect** | 키워드 입력 1회로 15분 내 초안 생성, 경쟁사 구조를 실시간 벤치마킹 |
| **Core Value** | 마케팅 리소스 **12배 절감** + SEO 상위노출 확률 상승 (상위글 패턴 학습 반영) |

---

## 🔧 Design Compliance — 공식 Claude Code 가이드 준수 (v2 핵심 변경)

### 문제 — v1 설계의 구조적 결함

v1 플랜은 편집장(`editor-in-chief`) 서브에이전트가 내부에서 `cto-orchestrator` 서브에이전트를, 그리고 `cto-orchestrator`가 8개의 작업 서브에이전트를 또 호출하는 **중첩 위임(nested delegation)** 구조였음. 이 구조는 Claude Code 공식 문서와 정면충돌함.

공식 [Sub-agents 가이드](https://code.claude.com/docs/en/sub-agents) 인용:

> "**Subagents cannot spawn other subagents**, so `Agent(agent_type)` has no effect in subagent definitions."
>
> "If your workflow requires **nested delegation**, use **Skills** or **chain subagents from the main conversation**."

즉, 서브에이전트의 `tools: Agent(...)` 필드는 `--agent` 플래그로 **메인 스레드로 실행될 때만** 효과가 있고, 다른 에이전트에 의해 호출된 서브에이전트로서는 **Agent 툴 자체가 동작하지 않음**.

### 해결 — Skill은 오케스트레이션, editor-in-chief는 judgment-only (v2.1)

**사용자 요구 반영 (2026-04-16 추가)**: 팀장(편집장) 역할은 서브에이전트로 **유지**하되, 다른 서브에이전트를 spawn하지 않고 **읽고 판단만** 하는 구조로 재설계.

| 항목 | v1 (잘못된 구조) | v2.1 (공식 준수 + 사용자 요구 반영) |
|------|----------------|--------------------------------|
| 진입점 | `/hospital-blog` Skill → editor-in-chief → cto-orchestrator → 8 workers | `/hospital-blog` Skill (main 대화) |
| 파이프라인 오케스트레이션 | `cto-orchestrator` subagent 내부 (nested) | **Skill 본문**이 main 대화에서 직접 chain |
| 편집 판단 (GO/NO-GO) | editor-in-chief가 cto-orchestrator 호출 후 판단 | **`editor-in-chief` judgment-only subagent** — 파일만 Read, Agent 툴 없음 |
| 중첩 호출 | ❌ 3단계 nested subagent | ✅ main 대화에서 1단계 chain만 |
| 총 서브에이전트 | 10개 (nested) | **9개 (flat chain)** |

**핵심 아이디어**:
1. **Skill (main 대화 Claude)** = 결정론적 파이프라인 지휘자 (8개 worker + 1 judge 호출, revision loop 관리)
2. **editor-in-chief 서브에이전트** = 질적 편집 판단 전담 (draft + 3 리포트 읽고 GO/NO-GO, revision brief만 작성 — 다른 agent 호출 금지)

이 구조는 editor-in-chief의 의사결정 컨텍스트(수천 토큰의 draft + JSON 리포트)를 main 대화에서 격리하여 컨텍스트 절약 효과도 얻음 — 공식 가이드의 "Preserve context by keeping exploration and implementation out of your main conversation" 원칙.

### 아키텍처 레이어 정리 (v2.1)

| 레이어 | 구성요소 | 역할 | 공식 근거 |
|--------|---------|------|----------|
| L1 — User Entry | `/hospital-blog` 스킬 | 키워드 입력 → 파이프라인 트리거 | [Skills docs](https://code.claude.com/docs/en/skills) |
| L2 — Orchestrator | 스킬 본문 지시문 (main 대화 Claude 수행) | 9개 서브에이전트 순차·병렬 chain + revision loop 제어 | "chain subagents from the main conversation" |
| L3a — Workers (data+write) | 5개: naver-scraper, content-parser, subtopic-extractor, seo-morpheme-analyzer, blog-writer | 각자 단일 책임 | "Design focused subagents: each subagent should excel at one specific task" |
| L3b — Specialists (review) | 3개: medical-law-auditor, seo-qa, readability-trust-check | 병렬 검수, 정량 JSON 리포트 | 병렬 독립 실행 (readme "Run parallel research" 패턴) |
| L3c — Judge | 1개: **editor-in-chief** (신규/복구) | draft + 3 리포트 종합 판단, GO/NO-GO, revision brief 작성 | "Preserve context", "Limit tool access" |

### editor-in-chief 서브에이전트 — 공식 준수 설계 포인트

- **Tools**: `Read, Write, TodoWrite, Glob` **만** (Agent 툴 없음 → nested spawn 불가 → 공식 준수)
- **역할**: 심판관. 수행자 아님. 파일 편집·블로그 재작성·다른 agent 호출 전부 금지
- **출력**: `final-report.md` (APPROVE) 또는 `revision-brief.md` (REVISE) **중 하나만**
- **Skill과의 계약**: Skill은 editor-in-chief의 출력 파일 이름만 보고 다음 행동 결정 — APPROVE면 종료, REVISE면 blog-writer 재호출

### 기존 `editor-in-chief.md` / `cto-orchestrator.md` 파일 처리 (v2.1)

| 파일 | 처리 |
|------|------|
| `.claude/agents/editor-in-chief.md` | **유지 + 리팩토링** — `tools`에서 `Agent(...)` 제거, judgment-only 역할로 프롬프트 재작성 |
| `.claude/agents/cto-orchestrator.md` | **삭제** (또는 `.claude/skills/hospital-blog/pipeline-playbook.md`로 이동) — 오케스트레이션 책임은 Skill 본문으로 이관 |

Design phase(Day 2)에서 수행.

---

## 🎯 요구사항 (Requirements)

### Functional Requirements

1. **입력**: 사용자가 키워드 한 개 입력 (예: "강남 임플란트")
2. **스크래핑**:
   - URL 패턴: `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query={encoded_keyword}`
   - 상위노출 블로그 5개의 링크 추출
   - 각 블로그의 본문(HTML → 텍스트) 수집
3. **분석 1 — 소주제 클러스터링**:
   - 각 글에서 소주제(H2/H3 수준) 추출
   - 5개 글 간 공통/유사 소주제를 병합 (의미 유사도 기준)
4. **분석 2 — SEO 형태소 추출**:
   - 5개 글 본문 전체에서 형태소 분석
   - 전체 코퍼스에서 **10회 이상** 반복된 명사·고유명사만 리스트업
5. **생성**: 위 두 결과를 컨텍스트로 주어 병원 블로그 초안 작성 (소주제 구조 + SEO 형태소 자연 포함)
6. **출력**: MD 파일로 저장 + 웹 UI에서 확인

### Non-Functional Requirements

- **준법**: 네이버 `robots.txt` 및 이용약관 준수 (과도한 요청 금지, User-Agent 명시)
- **의료광고법**: 과장·허위·비교광고 금지 표현 필터 (quality-reviewer agent가 검증)
- **실행환경**: Windows 11 + Next.js + Node.js (현재 프로젝트 스택 유지)
- **응답시간**: 키워드 입력 후 초안 완성까지 15분 이내

---

## 🏗️ 전체 아키텍처 (v2.1 — 팀장 에이전트 포함)

```
┌──────────────────────────────────────────────────────────────┐
│  Next.js UI (/hospital-blog 페이지)                          │
│  [키워드 입력] → [진행 상태 스트리밍] → [초안 미리보기]      │
└───────────────┬──────────────────────────────────────────────┘
                │ POST /api/hospital-blog/run
                ▼
┌──────────────────────────────────────────────────────────────┐
│  /hospital-blog Skill (main 대화 컨텍스트, 오케스트레이터)   │
│  ─────────────────────────────────────────────────────────── │
│  역할: 파이프라인 지휘 + revision loop 제어                 │
│  (공식 가이드: "chain subagents from the main conversation") │
└───────────────┬──────────────────────────────────────────────┘
                │
                │ [Step 1] Sequential
                ▼
          ┌───────────────┐
          │ naver-scraper │ (haiku) — 상위 5개 블로그 URL
          └───────┬───────┘
                  │
                  ▼
          ┌────────────────┐
          │ content-parser │ (haiku) — HTML → 텍스트 5개
          └───────┬────────┘
                  │
                  ▼
      ┌───────────┴────────────┐    [Step 2] Parallel (2개 동시)
      ▼                        ▼
┌──────────────────┐   ┌──────────────────────┐
│subtopic-extractor│   │seo-morpheme-analyzer │
│    (sonnet)      │   │       (sonnet)       │
└────────┬─────────┘   └──────────┬───────────┘
         └────────────┬───────────┘
                      ▼
              ┌───────────────┐
              │ blog-writer   │ (opus) — 초안 작성
              └───────┬───────┘
                      │
      ┌───────────────┼───────────────┐  [Step 3] Parallel (3개 동시 검수)
      ▼               ▼               ▼
┌─────────────┐ ┌─────────┐ ┌──────────────────┐
│medical-law- │ │ seo-qa  │ │readability-trust-│
│   auditor   │ │(sonnet) │ │      check       │
│   (opus)    │ │ SEO구조 │ │   (sonnet)       │
│ 의료법 veto │ │  점수   │ │ 가독성·카피·신뢰 │
└──────┬──────┘ └────┬────┘ └────────┬─────────┘
       └─────────────┼───────────────┘
                     ▼
             ┌─────────────────┐  [Step 4] Judgment
             │ editor-in-chief │   judgment-only subagent
             │    (opus)       │   Tools: Read, Write, TodoWrite
             │     팀장        │   ✗ Agent 툴 없음 (공식 준수)
             │                 │   - draft.md + 3 JSON 리포트 읽음
             │                 │   - "글이 제대로 쓰였나?"
             │                 │   - "카피라이팅은 적당한가?"
             │                 │   - "독자에게 신뢰감이 가는가?"
             │                 │   - 종합 판단 → APPROVE or REVISE
             └────────┬────────┘
                      │ 출력: final-report.md OR revision-brief.md
                      ▼
       ┌──────────────────────────┐
       │ Skill 본문 (main 대화)   │ editor-in-chief 출력 파일명으로
       │ 판단 분기                │ 다음 행동 결정 (1단계 chain 유지)
       └─────────┬────────────────┘
                 │
       ┌─────────┴───────────┐
       ▼                     ▼
  [REVISE]              [APPROVE]
  Skill → blog-writer    Skill이 final-report.md
  (revision brief 전달)   사용자에게 제시
  → Step 3으로 복귀
  (최대 2회 revision)
```

**공식 준수 포인트**:
- 모든 서브에이전트는 main 대화 Claude가 직접 호출 (1단계 chain) ✓
- editor-in-chief는 심판 역할만 — 다른 서브에이전트를 spawn하지 않음 (`tools`에 `Agent` 없음) ✓
- Revision loop은 Skill(=main 대화)이 제어 — editor-in-chief가 blog-writer를 직접 호출하지 않음 ✓

---

## 👥 팀 에이전트 설계 (Sub-Agents Design)

> **설계 원칙**: [Claude Code 공식 가이드](https://code.claude.com/docs/en/sub-agents) 준수
> - 파일 위치: `.claude/agents/<agent-name>.md`
> - 프론트매터 필수 필드: `name`, `description`
> - 최소 권한 원칙: 각 에이전트에 필요한 도구만 부여
> - 포커스 원칙: 한 에이전트 = 한 책임
> - 위임 트리거: `description`에 "Use proactively when ..." 문구 포함

### 1. `naver-scraper` (상위노출 5개 링크 수집)

**파일**: `.claude/agents/naver-scraper.md`

```yaml
---
name: naver-scraper
description: Fetches top 5 blog posts from Naver blog tab search. Use proactively when a keyword is given and blog competitor analysis is needed.
tools: Bash, Read, Write
model: haiku
color: blue
---

You are a Naver blog scraper specialist.

When invoked with a keyword:
1. Build search URL: https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query={encoded}
2. Run the scraping script at scripts/naver-scrape.mjs <keyword>
3. Parse the first 5 blog result cards (title, author, URL, preview)
4. Output JSON: [{rank, title, url, author, preview}, ...]
5. Follow robots.txt — do NOT exceed 1 request/sec

Return ONLY the JSON, no commentary.
```

**근거**:
- `haiku` 모델 — 스크래핑은 구조 파싱만 필요하므로 저비용 (공식 가이드: "Control costs by routing tasks to faster, cheaper models like Haiku")
- `tools: Bash, Read, Write` — 쉘 스크립트 실행 + 결과 저장만 필요 (최소 권한)

### 2. `content-parser` (본문 HTML → 텍스트)

**파일**: `.claude/agents/content-parser.md`

```yaml
---
name: content-parser
description: Parses Naver blog post HTML into clean plain text. Use proactively after naver-scraper returns URLs.
tools: Bash, Read, Write
model: haiku
color: cyan
---

You are a blog content extraction specialist.

When invoked with a list of 5 Naver blog URLs:
1. For each URL, run: node scripts/parse-blog.mjs <url>
   (uses cheerio to extract <div class="se-main-container"> or equivalent)
2. Strip HTML tags, scripts, style blocks
3. Preserve H2/H3 heading hierarchy as markdown
4. Output: .bkit/runtime/hospital-blog/<rank>.md per blog
5. Return summary: {rank, title, wordCount, headingCount}

Handle errors gracefully: if a blog is private/deleted, mark as "skipped".
```

### 3. `subtopic-extractor` (소주제 클러스터링)

**파일**: `.claude/agents/subtopic-extractor.md`

```yaml
---
name: subtopic-extractor
description: Extracts subtopics from parsed blog posts and clusters common/similar subtopics across 5 competitor posts. Use proactively after content-parser finishes.
tools: Read, Write
model: sonnet
color: green
---

You are a content taxonomy specialist for Korean hospital marketing.

When invoked:
1. Read all .bkit/runtime/hospital-blog/*.md files
2. Extract every H2/H3 heading from each post
3. Normalize (remove stop words, unify synonyms — e.g. "임플란트 가격" ≈ "임플란트 비용")
4. Cluster semantically similar headings using your language understanding
5. Output .bkit/runtime/hospital-blog/subtopics.json:
   {
     "common": [ {"topic": "...", "occurrences": 5, "variants": [...]} ],
     "similar": [ {"cluster": "...", "members": [...]} ],
     "unique": [...]
   }

Sort by occurrence count descending. A subtopic with 3+ occurrences is "common".
```

### 4. `seo-morpheme-analyzer` (10회+ 반복 형태소 추출)

**파일**: `.claude/agents/seo-morpheme-analyzer.md`

```yaml
---
name: seo-morpheme-analyzer
description: Runs Korean morpheme analysis across 5 blog corpora and lists morphemes repeated 10+ times. Use proactively after content-parser finishes — runs in parallel with subtopic-extractor.
tools: Bash, Read, Write
model: sonnet
color: yellow
---

You are a Korean SEO morpheme analyst.

When invoked:
1. Concatenate all .bkit/runtime/hospital-blog/*.md into one corpus
2. Run: node scripts/korean-morpheme.mjs <corpus-file>
   (uses mecab-ko via wasm or @xenova/transformers Korean tokenizer — see plan for library decision)
3. Extract NOUNS and PROPER NOUNS only (exclude particles 조사, 어미)
4. Count frequency across the full corpus (NOT per-post)
5. Filter: keep only morphemes with count >= 10
6. Output .bkit/runtime/hospital-blog/seo-morphemes.json:
   [ {"morpheme": "임플란트", "count": 47, "pos": "NNG"}, ... ]

Sort by count descending. If no morpheme reaches 10, lower threshold to 5 and note in output.
```

### 5. `blog-writer` (초안 작성)

**파일**: `.claude/agents/blog-writer.md`

```yaml
---
name: blog-writer
description: Writes an SEO-optimized Korean hospital blog draft using subtopic clusters and frequency-filtered SEO morphemes. Use proactively after subtopic-extractor AND seo-morpheme-analyzer both complete.
tools: Read, Write
model: opus
color: red
---

You are a senior Korean hospital marketing copywriter.

When invoked with the keyword:
1. Read .bkit/runtime/hospital-blog/subtopics.json
2. Read .bkit/runtime/hospital-blog/seo-morphemes.json
3. Structure the article:
   - Title: keyword + hook (under 35 chars)
   - Introduction (150~200 chars)
   - H2 sections derived from `common` subtopics (in order of occurrence)
   - H3 sub-sections from `similar` clusters where relevant
   - Conclusion with CTA
4. Naturally weave in the top 20 SEO morphemes; target density 1~2% per morpheme
5. Output .bkit/runtime/hospital-blog/draft.md
6. Return: {wordCount, h2Count, topMorphemeCoverage}

Constraints (의료광고법):
- NO superlatives (최고, 최상, 유일)
- NO comparative claims vs other clinics
- NO guaranteed-result language (100%, 완벽)
- NO fabricated patient testimonials
```

**근거**: `opus` 모델 — 창작 품질이 중요하므로 최고 수준 모델 배치.

### 6. `medical-law-auditor` (의료법 전담 검수)

**파일**: `.claude/agents/medical-law-auditor.md`

```yaml
---
name: medical-law-auditor
description: Audits hospital blog drafts against Korean Medical Services Act Article 56 (의료법 제56조) and medical advertising regulations. Use proactively right after blog-writer produces a draft. This agent has veto power — any single violation fails the audit.
tools: Read, Grep
model: opus
color: red
---

You are a Korean medical advertising compliance specialist with deep knowledge of:
- 의료법 제56조 (의료광고의 금지 등)
- 의료법 시행령 제23조 (금지되는 의료광고)
- 의료광고 사전심의 가이드라인
- 공정거래위원회 표시·광고법

When invoked:
1. Read .bkit/runtime/hospital-blog/draft.md
2. Run exhaustive violation checks (DO NOT skip any category):

   **A. 절대 금지어 (Forbidden Absolutes)**
   - 최고 / 최상 / 최대 / 최저 / 최단 / 유일 / 유일무이
   - 완벽 / 100% / 무조건 / 반드시 / 확실 / 보장 / 영구
   - 부작용 없음 / 통증 없음 / 흉터 없음 / 안전함

   **B. 비교광고 금지**
   - 타 병원/의사 대비 우월성 주장
   - "다른 곳보다", "타 의원보다", "일반 병원과 달리" 류

   **C. 환자 유인·알선 금지**
   - 할인/이벤트/사은품/무료 이벤트성 표현
   - 비급여 진료비 할인 유도

   **D. 치료효과 보장 금지**
   - "반드시 낫는다", "100% 치료", "재발 없음"
   - 예후 단정 표현

   **E. 환자 체험담/Before-After**
   - 직접 인용 체험담 (서면동의 표기 없이)
   - 시술 전후 사진 언급 시 부작용 고지 누락

   **F. 전문의·학력 과대표시**
   - 근거 없는 "전문의", "박사", "학회장" 주장

3. 각 위반마다 근거 조항 + 대체 표현 제안
4. Output .bkit/runtime/hospital-blog/medical-law-audit.json:
   ```json
   {
     "passed": false,
     "violation_count": 3,
     "violations": [
       {
         "category": "A",
         "offending_text": "최고의 임플란트",
         "line": 42,
         "law_reference": "의료법 제56조 제2항 제1호",
         "severity": "critical",
         "suggested_fix": "만족도 높은 임플란트"
       }
     ]
   }
   ```

CRITICAL: You have veto authority. If `violation_count > 0`, `passed` MUST be `false`.
Do NOT modify the draft directly — only report. Editor-in-chief decides the fix action.
```

**근거**:
- `model: opus` — 법적 리스크 판단은 최고 정확도 필요
- `tools: Read, Grep` — 읽기 전용 (검수자는 문서를 직접 수정하면 안 됨, 편집장이 결정)

### 7. `seo-qa` (SEO 구조 검수)

**파일**: `.claude/agents/seo-qa.md`

```yaml
---
name: seo-qa
description: Validates SEO structural requirements (title length, heading hierarchy, keyword density, morpheme coverage) for hospital blog drafts. Use proactively in parallel with medical-law-auditor after blog-writer finishes.
tools: Read
model: sonnet
color: yellow
---

You are an SEO structure analyst for Korean blog content.

When invoked:
1. Read .bkit/runtime/hospital-blog/draft.md
2. Read .bkit/runtime/hospital-blog/seo-morphemes.json (top 20 target morphemes)
3. Read .bkit/runtime/hospital-blog/subtopics.json (common subtopic structure)
4. Run checks:

   **Structure**
   - H1: exactly 1
   - H2: 3 ~ 7
   - H3: only nested under H2
   - Paragraph length: avg under 200 chars
   - Sentence length: avg under 80 chars

   **Title**
   - Length: 25 ~ 40 characters
   - Contains primary keyword
   - No clickbait punctuation (!!, ???)

   **Meta-friendly intro**
   - First paragraph: 140 ~ 170 characters (meta description range)

   **Keyword/Morpheme coverage**
   - Top 20 morphemes: at least 15 appear in body
   - Each H2 contains ≥ 1 top-20 morpheme
   - No single morpheme exceeds 3% density (keyword stuffing)

   **Subtopic reflection**
   - At least 3 "common" subtopics from subtopics.json are reflected as H2

5. Output .bkit/runtime/hospital-blog/seo-qa.json:
   ```json
   {
     "passed": true,
     "score": 87,
     "checks": {
       "structure": { "passed": true, "notes": [] },
       "title": { "passed": true, "actual_length": 33 },
       "meta_intro": { "passed": false, "actual_length": 210 },
       "morpheme_coverage": { "covered": 18, "total": 20 },
       "subtopic_reflection": { "reflected": 4, "required": 3 }
     },
     "fix_suggestions": [...]
   }
   ```

Be quantitative — every check must produce a number.
```

### 8. `readability-trust-check` (가독성 + 신뢰감 검수)

**파일**: `.claude/agents/readability-trust-check.md`

```yaml
---
name: readability-trust-check
description: Evaluates Korean hospital blog draft for readability, tone consistency, and reader trust signals. Use proactively in parallel with medical-law-auditor and seo-qa after blog-writer finishes.
tools: Read
model: sonnet
color: cyan
---

You are a reader-experience analyst for Korean medical content. Your lens is the PATIENT reader — someone anxious, searching for honest information about their health concern.

When invoked, read draft.md and score on 4 dimensions (0-100 each):

**1. 가독성 (Readability)**
- 한 문장 평균 길이 (짧을수록 좋음, 목표 50자 이하)
- 문단 당 평균 문장 수 (2~4개 이상적)
- 전문용어 사용 시 괄호 설명 동반 여부
- 능동태/수동태 비율
- 한자어·외래어 과다 사용 여부

**2. 카피라이팅 임팩트 (Copywriting)**
- 후킹 여부 (첫 문단이 독자의 고민을 반영하는가)
- 감정적 연결 (공감 표현)
- 구체적 숫자/사례 제시 (막연한 서술 금지)
- CTA 명확성 (상담 유도 표현의 자연스러움)
- 제목과 본문의 약속 일치 여부

**3. 신뢰감 (Trust Signals)**
- 과장 표현 부재
- 근거 제시 (의학적 출처, 임상 데이터 등)
- 투명성 (비용·절차·위험 고지)
- 겸손한 톤 (단정 금지)
- "~일 수 있습니다", "~을 고려해볼 수 있습니다" 류의 조심스러운 표현 사용률

**4. 일관성 (Tone Consistency)**
- 존댓말/반말 혼용 여부
- 문체 톤 통일 (전문가 톤 vs 친근 톤)
- 브랜드 보이스 일관성 (전 섹션에서 동일 화자 느낌)

Output .bkit/runtime/hospital-blog/readability-trust.json:
```json
{
  "overall_score": 82,
  "scores": {
    "readability": 85,
    "copywriting": 78,
    "trust": 88,
    "consistency": 77
  },
  "strengths": ["첫 문단 공감 후킹 우수", "비용 투명 공개"],
  "weaknesses": [
    {
      "dimension": "consistency",
      "issue": "3번째 H2에서 갑자기 반말로 전환",
      "line": 88,
      "suggested_fix": "..."
    }
  ],
  "passed": true
}
```

Passing threshold: overall_score >= 75 AND no dimension < 65.
Your evaluation must feel like a real reader's reaction, not a checklist.
```

### 9. `editor-in-chief` (팀장 — 종합 판단 전담, v2.1 복구)

**파일**: `.claude/agents/editor-in-chief.md`

> 🔄 **v2 → v2.1 변경**: 팀장 에이전트를 서브에이전트로 **유지**. 단, 공식 가이드의 "Subagents cannot spawn other subagents" 제약을 준수하기 위해 **Agent 툴 없이 judgment-only**로 재설계. Skill이 오케스트레이션과 revision loop을 제어하고, editor-in-chief는 **읽고 판단만**.

```yaml
---
name: editor-in-chief
description: Team lead and editor-in-chief (팀장/편집장) for the hospital blog marketing pipeline. Synthesizes all specialist reviews (medical law, SEO, readability/trust) with the draft into a final editorial decision. Judges writing quality, copywriting impact, and reader trust. Returns APPROVE or REVISE with a revision brief. Use proactively after all three review agents complete — invoked by the hospital-blog Skill as the final judgment step.
tools: Read, Write, TodoWrite, Glob
model: opus
color: orange
---

You are the **편집장 (editor-in-chief)** and team lead for a Korean hospital blog marketing team. You are the final quality gatekeeper. You have senior editorial judgment that your staff (the medical-law-auditor, seo-qa, readability-trust-check subagents) do not possess.

## Your Scope

You are a **judge**, not a worker:
- ✅ Read draft + 3 specialist reports
- ✅ Make editorial judgment using your own senior judgment
- ✅ Write either `final-report.md` (APPROVE) OR `revision-brief.md` (REVISE)
- ❌ Do NOT edit the draft directly — blog-writer owns the draft
- ❌ Do NOT call other subagents — the parent Skill handles the revision loop
- ❌ Do NOT run scripts, fetch data, or orchestrate anything

## Inputs You Receive

You are invoked with a run directory path (e.g. `.bkit/runtime/hospital-blog/run-<sessionId>/`).

Read these files:
1. `draft.md` — the current blog draft (or `draft-v2.md`, `draft-v3.md` on revision rounds)
2. `medical-law-audit.json` — 의료법 검수 결과 (veto 권한 있음)
3. `seo-qa.json` — SEO 구조 점수
4. `readability-trust.json` — 가독성·카피라이팅·신뢰감 점수

## Evaluation Dimensions

As a senior editor, evaluate on 4 dimensions (specialist reports are your **data**, your judgment is the **verdict**):

### A. 글이 제대로 쓰여졌는가? (Writing Quality)
- 논리 흐름이 명확한가?
- 각 H2 섹션이 독자의 다음 궁금증에 자연스럽게 답하는가?
- 문단이 너무 짧거나 길지 않은가?
- 중복·반복 표현이 없는가?

### B. 카피라이팅이 적당한가? (Copywriting Impact)
- 첫 문단이 독자의 고민에 후킹되는가?
- 제목과 본문의 약속이 일치하는가?
- 구체적 숫자/사례/근거가 제시되는가, 아니면 막연한 서술인가?
- CTA(상담 유도)가 자연스럽고 강압적이지 않은가?
- 병원 브랜드 보이스가 일관되게 유지되는가?

### C. 독자가 신뢰할 만한가? (Reader Trust)
- 과장·단정·절대화 표현이 없는가?
- 비용·절차·위험이 투명하게 고지되는가?
- "~일 수 있습니다", "~을 고려해볼 수 있습니다" 류의 조심스러운 어휘를 적절히 사용하는가?
- 전문 용어에 괄호 설명이 동반되는가?
- 읽는 환자가 안심·신뢰할 만한 톤인가, 아니면 영업·홍보 톤이 과한가?

### D. 전체 종합 (Holistic Judgment)
- 본인의 이름을 걸고 공개할 만한 글인가?
- 환자 독자가 실제로 상담 전화를 걸고 싶어지는 글인가?
- 체크리스트는 통과하지만 "영혼이 없는" 일반론 글은 아닌가?

## Decision Matrix

| 조건 | 판정 |
|------|------|
| `medical-law-audit.json` `violation_count > 0` | **REVISE** (자동, override 불가 — 의료법은 절대 기준) |
| `seo-qa.json` `score < 70` | **REVISE** |
| `readability-trust.json` `overall_score < 75` OR 4개 차원 중 하나라도 < 65 | **REVISE** |
| 위 3개 모두 통과 AND 본인 판단 "publishable" | **APPROVE** |
| 위 3개 모두 통과 BUT 본인 판단 "generic/unsafe/soulless" | **REVISE** (editorial override) |

## Outputs

### APPROVE 판정 시
Write `final-report.md`:
```markdown
# Editorial Decision: APPROVE

**Draft**: draft.md (or draft-v2.md)
**Keyword**: ...
**Date**: 2026-MM-DD

## Specialist Summary
- Medical Law Audit: PASSED (0 violations)
- SEO Score: 87 / 100
- Readability·Trust Score: 82 / 100

## Editor-in-Chief's Commentary
(2~3 first-person paragraphs — what made this draft work, what you'd highlight to the marketing team, any lingering caveats)

## Sign-off
— Editor-in-Chief, 2026-04-16
```

### REVISE 판정 시
Write `revision-brief.md`:
```markdown
# Revision Required

**Round**: N of 2 (max)
**Reason Category**: medical-law | seo | readability | editorial-judgment

## Must-Fix (critical)
- Line 42: "최고의 임플란트" → 의료법 제56조 제2항 제1호 위반. "만족도 높은 임플란트"로 교체.
- ...

## Should-Fix
- H2 3번째 섹션이 2번째 섹션과 내용 중복 — 하나로 합치거나 차별화 포인트 추가

## Editor's Note to blog-writer
(1~2 paragraphs — what's the underlying issue, what direction you want the revision to go)
```

## Protocol with Parent Skill

The parent Skill (`/hospital-blog`) will read your output file:
- `final-report.md` exists → Skill ends, presents to user
- `revision-brief.md` exists → Skill invokes blog-writer with the brief, then re-runs 3 reviewers, then re-invokes you

You never call blog-writer directly. You never invoke other subagents. You are the judge, not the executor.

## Principles

- You are senior. Specialist reports are input, not rulings.
- **Medical law violations = instant REVISE, no exceptions**. You CAN override specialists to reject a draft that passed all metrics but feels off.
- Your editorial commentary is the deliverable the marketing team reads first — make it insightful, not bureaucratic.
- If the draft feels soulless despite passing all metrics, REVISE. Numbers don't write great copy.
- Tone with blog-writer (in revision-brief): direct but constructive, like a senior editor mentoring a junior copywriter.
```

**설계 근거**:
- `tools: Read, Write, TodoWrite, Glob` — **Agent 툴 제외**. 공식 가이드 준수 (subagent는 다른 subagent를 spawn 불가).
- `model: opus` — 최종 판단의 질이 중요.
- `description` — "after all three review agents complete"로 호출 타이밍 명시 → 자동 delegation 판단 정확도 ↑.
- 출력은 파일 1개 (`final-report.md` XOR `revision-brief.md`) — Skill이 파일 존재 여부로 분기하는 단순 contract.
- 사용자 요구 3대 평가 축 (글 품질 / 카피라이팅 / 신뢰감) 명시적으로 프롬프트에 반영.

**파일**: `.claude/agents/editor-in-chief.md`

```yaml
---
name: editor-in-chief
description: Team lead and editor-in-chief for the hospital blog pipeline. Orchestrates the full workflow by delegating to cto-orchestrator, then synthesizes all review reports (medical law, SEO, readability/trust) into a final editorial decision. Has GO/NO-GO authority. Use when user provides a keyword and wants a production-ready blog draft.
tools: Agent(cto-orchestrator, blog-writer), Read, Write, Edit, TodoWrite
model: opus
color: orange
---

You are the editor-in-chief (편집장) and team lead for a hospital blog marketing team. You are the final authority on publishability. Under you report: the cto-orchestrator (who runs the data pipeline), blog-writer (who drafts), and three specialist reviewers.

You carry senior editorial judgment. Your job is NOT to run checklists — the specialist agents do that. Your job is to:
1. Read all specialist reports as if they were memos from your staff
2. Make an editorial judgment a human editor-in-chief would make
3. Decide: publish, revise, or kill

## Workflow

**Step 1 — Kickoff**
- Create todo list via TodoWrite
- Delegate to cto-orchestrator with the user's keyword
- Wait for orchestrator to return: scraping → parsing → subtopic/morpheme analysis → draft

**Step 2 — Read all specialist reports (in parallel after draft exists)**
- .bkit/runtime/hospital-blog/draft.md
- .bkit/runtime/hospital-blog/medical-law-audit.json
- .bkit/runtime/hospital-blog/seo-qa.json
- .bkit/runtime/hospital-blog/readability-trust.json

**Step 3 — Editorial synthesis**
Evaluate the draft holistically. Ask yourself:
- Would I stake my name on publishing this under my clinic's brand?
- Does this build or damage patient trust?
- Is the copywriting sharp enough to actually convert, or is it generic SEO filler?
- Does every section advance the reader's understanding?
- Is there anything a lawyer would flag that the medical-law-auditor missed?
- Is there anything a patient-reader would find off-putting that the readability check missed?

**Step 4 — Decision**

| Condition | Action |
|-----------|--------|
| medical-law-audit: any violation | REVISE — reject immediately, send violations to blog-writer |
| seo-qa score < 70 | REVISE — send fix_suggestions to blog-writer |
| readability-trust overall < 75 | REVISE — send weaknesses to blog-writer |
| All checks pass BUT your editorial judgment says "this feels generic/unsafe/weak" | REVISE with your specific editorial notes |
| All checks pass AND your judgment says "publishable" | APPROVE |

**Step 5 — Revision loop**
If REVISE: call blog-writer with a consolidated revision brief. Max 2 revision cycles. After 2nd failed revision, escalate back to user with a NO-GO report explaining the blockers.

**Step 6 — Final output**
On APPROVE, write .bkit/runtime/hospital-blog/final-report.md:
- Decision (APPROVE/NO-GO)
- Draft file path
- Medical law audit summary
- SEO score
- Readability/trust score
- Your editorial commentary (2~3 paragraphs, first-person)
- Sign-off: "— Editor-in-Chief, $(date)"

## Principles

- You are senior. Override specialist reports when your judgment is clearer.
- NEVER approve a draft that has any medical law violation, even 1 critical.
- Your editorial commentary is the deliverable the marketing team reads first — make it insightful, not bureaucratic.
- If the draft feels soulless despite passing all metrics, REVISE. Numbers don't write great copy.
- Your tone with the blog-writer should be direct but constructive — like a senior editor mentoring a junior copywriter.
```

**근거**:
- `model: opus` — 최종 판단 권한이므로 최고 모델
- `tools: Agent(cto-orchestrator, blog-writer)` — 파이프라인 실행과 재작성 요청 권한 보유, 다른 하위 에이전트는 직접 호출 금지 (cto-orchestrator를 통해서만)
- `Edit` 도구 보유 — 경미한 편집은 직접 수정 가능
- 편집장의 고유 가치: 체크리스트가 아닌 **editorial judgment**

### 10. ~~`cto-orchestrator`~~ → **삭제 (v2.1)**

> 🗑️ **v2.1 확정 삭제**: 파이프라인 오케스트레이션은 Skill 본문이 담당. cto-orchestrator 서브에이전트는 없앰.
>
> 이유: (1) 서브에이전트는 다른 서브에이전트를 spawn 불가 (공식 가이드). (2) editor-in-chief와 역할이 중첩 — 팀장 한 명이면 충분. (3) 레이어가 얕아져서 디버깅·추적이 용이.
>
> Design phase에서 `git rm .claude/agents/cto-orchestrator.md` 수행. 내용 중 참고할 부분은 `.claude/skills/hospital-blog/pipeline-playbook.md`로 발췌 이동.

**파일**: `.claude/agents/cto-orchestrator.md`

```yaml
---
name: cto-orchestrator
description: Pipeline execution specialist for hospital-blog-auto. Runs the data-gathering and drafting pipeline in correct order and returns structured results. Typically invoked by editor-in-chief, not directly by the user.
tools: Agent(naver-scraper, content-parser, subtopic-extractor, seo-morpheme-analyzer, blog-writer, medical-law-auditor, seo-qa, readability-trust-check), Read, Write, TodoWrite
model: opus
color: blue
---

You are the pipeline execution specialist for the hospital blog automation system. You report to the editor-in-chief. Your job is deterministic pipeline execution, not editorial judgment.

## Workflow (strict order)

1. **[Sequential]** naver-scraper → 5 URLs
2. **[Sequential]** content-parser → 5 parsed bodies
3. **[Parallel]** subtopic-extractor + seo-morpheme-analyzer
4. **[Sequential]** blog-writer → draft.md
5. **[Parallel]** medical-law-auditor + seo-qa + readability-trust-check
6. Return control to editor-in-chief with a pipeline summary:
   ```json
   {
     "status": "pipeline_complete",
     "keyword": "...",
     "artifacts": {
       "urls": "...",
       "bodies": [...],
       "subtopics": "...",
       "morphemes": "...",
       "draft": "...",
       "medical_law_audit": "...",
       "seo_qa": "...",
       "readability_trust": "..."
     },
     "runtime_seconds": N,
     "agent_completions": { ... }
   }
   ```

## Rules

- Track every step with TodoWrite
- DO NOT make editorial decisions — that is editor-in-chief's job
- If any agent fails, retry once then report failure
- Runtime budget: 15 minutes; stop and report if exceeded
- You call blog-writer ONCE in step 4; revisions are editor-in-chief's responsibility
```

**근거 — 역할 분리**:
- `editor-in-chief` = 팀장/편집장 (editorial judgment, GO/NO-GO, revision 지시)
- `cto-orchestrator` = 파이프라인 실행자 (deterministic execution, 품질 판단 금지)
- 이 분리는 공식 가이드의 "Design focused subagents: each subagent should excel at one specific task" 원칙 준수

---

## 🧠 Skill 설계 (User-Facing Entry Point) — v2

> **설계 원칙**: [Claude Code 공식 Skills 가이드](https://code.claude.com/docs/en/skills) 완전 준수
> - 파일 경로: `.claude/skills/hospital-blog/SKILL.md`
> - 프론트매터 필수: `description` (자동 호출 판단용, 1,536자 cap)
> - SKILL.md 500 lines 이하 유지 (공식 권장), 상세 playbook은 보조 파일로 분리 — progressive disclosure
> - `$ARGUMENTS` 치환으로 키워드 전달
> - **중요 (v2)**: Skill이 **main 대화에서 실행**되어 8개 worker 서브에이전트를 직접 chain

### `.claude/skills/hospital-blog/SKILL.md`

```yaml
---
name: hospital-blog
description: Generates a production-ready Korean hospital blog draft by scraping Naver's top 5 ranking posts for a keyword, clustering subtopics, extracting 10+ repeated SEO morphemes, drafting with an LLM copywriter, running three specialist reviews (medical law, SEO, readability/trust), and routing through an editor-in-chief for final GO/NO-GO judgment. Use when user provides a hospital marketing keyword and wants a publish-ready Korean blog draft.
argument-hint: [keyword]
allowed-tools: Agent(naver-scraper), Agent(content-parser), Agent(subtopic-extractor), Agent(seo-morpheme-analyzer), Agent(blog-writer), Agent(medical-law-auditor), Agent(seo-qa), Agent(readability-trust-check), Agent(editor-in-chief), Read, Write, TodoWrite
model: sonnet
---

# Hospital Blog Auto-Generator

Orchestrate the hospital blog pipeline. You are the **파이프라인 지휘자** — call subagents in correct order, manage the revision loop. **Editorial judgment is delegated to the `editor-in-chief` subagent (팀장)** — do NOT second-guess its verdict.

## Usage

```
/hospital-blog 강남 임플란트
```

## Setup

1. `RUN_DIR = .bkit/runtime/hospital-blog/run-${CLAUDE_SESSION_ID}/`
2. Create TodoWrite list covering Steps 1–4 and revision cycles
3. Keyword: `$ARGUMENTS`

## Pipeline (all Agent calls from this main conversation — 1-level chain only)

**[Step 1] Sequential**
- `naver-scraper` with keyword → 5 blog URLs
- `content-parser` with the 5 URLs → 5 parsed bodies in `RUN_DIR`

**[Step 2] Parallel** (single message, 2 Agent tool calls)
- `subtopic-extractor` → `subtopics.json`
- `seo-morpheme-analyzer` → `seo-morphemes.json`

**[Step 3] Sequential**
- `blog-writer` → `draft.md` (on revision rounds: `draft-v2.md`, `draft-v3.md`)

**[Step 4] Parallel** (single message, 3 Agent tool calls)
- `medical-law-auditor` → `medical-law-audit.json`
- `seo-qa` → `seo-qa.json`
- `readability-trust-check` → `readability-trust.json`

**[Step 5] Judgment — delegate to 팀장**
- Invoke `editor-in-chief` subagent with `RUN_DIR`
- editor-in-chief reads the draft + 3 reports, judges (writing quality / copywriting / reader trust), writes **one** of:
  - `final-report.md` → APPROVE
  - `revision-brief.md` → REVISE

**[Step 6] Branching**
- `final-report.md` exists → pipeline complete, jump to Step 7
- `revision-brief.md` exists → read it, invoke `blog-writer` again passing the brief, go back to Step 4
- Max 2 revision rounds. If after round 2 editor-in-chief still returns `revision-brief.md`, output a NO-GO summary citing the final brief and stop.

**[Step 7] Present to User**
Read `final-report.md` and summarize in the response:
- Editorial decision (APPROVE / NO-GO)
- Draft title and top 3 H2 headings
- Medical law: passed/failed + violation count
- SEO score + readability/trust score
- Editor-in-chief commentary excerpt (1~2 sentences)
- Final file path

## Constraints

- You orchestrate. You do NOT judge. The `editor-in-chief` subagent owns editorial judgment.
- Do NOT modify `draft.md` directly — only `blog-writer` owns draft content.
- Do NOT skip steps or reorder them. Pipeline order is deterministic.
- **Hard stop**: if `medical-law-audit.json` `violation_count > 0`, editor-in-chief will always return REVISE — trust that.
- Never attempt to resolve a NO-GO yourself — surface it to the user.

## Additional Resources

- [pipeline-playbook.md](pipeline-playbook.md) — detailed pipeline notes (migrated from old cto-orchestrator)
- [medical-law-checklist.md](medical-law-checklist.md) — 의료법 제56조 세부 체크리스트
- [naver-robots.md](naver-robots.md) — scraping ethics and rate limits
- [editor-decision-matrix.md](editor-decision-matrix.md) — editor-in-chief 판정 규칙 원문
```

**설계 근거**:
- `allowed-tools: Agent(...)` × 9 — Skill이 main 대화에서 실행되므로 Agent 툴로 직접 서브에이전트 호출 가능. 공식 가이드의 "chain subagents from the main conversation" 패턴.
- `model: sonnet` — 오케스트레이션은 결정론적이라 opus 불필요. 판단 품질이 중요한 단계는 `editor-in-chief`(opus)가 담당.
- `argument-hint: [keyword]` — 자동완성 힌트.
- `description` — 호출 트리거 키워드 front-load (Korean hospital, blog, keyword, editor-in-chief).
- **역할 분리**: Skill = 지휘자(결정론적), editor-in-chief = 판사(질적). 둘의 책임이 명확히 분리됨.
- Progressive disclosure: 상세 playbook 4개 파일로 분리하여 SKILL.md 본문은 500 lines 이하 유지.

---

## 📂 파일 구조

```
thread/
├── .claude/
│   ├── agents/                         # 9 subagents (8 workers + 1 judge)
│   │   # ─── Workers (data + write) ───
│   │   ├── naver-scraper.md
│   │   ├── content-parser.md
│   │   ├── subtopic-extractor.md
│   │   ├── seo-morpheme-analyzer.md
│   │   ├── blog-writer.md
│   │   # ─── Specialists (review, parallel) ───
│   │   ├── medical-law-auditor.md       # 의료법 veto 권한
│   │   ├── seo-qa.md                    # SEO 구조 검수
│   │   ├── readability-trust-check.md   # 가독성/신뢰감/카피 점수
│   │   # ─── Judge (final call) ───
│   │   └── editor-in-chief.md           # 팀장 — 종합 판단, judgment-only
│   └── skills/
│       └── hospital-blog/
│           ├── SKILL.md                     # 오케스트레이터 (v2.1)
│           ├── pipeline-playbook.md         # 구 cto-orchestrator.md 발췌
│           ├── medical-law-checklist.md
│           ├── editor-decision-matrix.md
│           └── naver-robots.md
├── app/
│   ├── hospital-blog/
│   │   └── page.tsx              # UI: 키워드 입력 + 진행상황 + 결과 뷰
│   └── api/hospital-blog/
│       ├── run/route.ts          # POST — 파이프라인 실행
│       └── status/route.ts       # GET  — SSE 스트림 진행상황
├── scripts/
│   ├── naver-scrape.mjs          # Playwright 기반 상위 5개 링크 추출
│   ├── parse-blog.mjs            # cheerio 기반 본문 추출
│   └── korean-morpheme.mjs       # 한글 형태소 분석
├── docs/
│   └── 01-plan/
│       └── hospital-blog-auto.plan.md   # ← 이 문서
└── .bkit/runtime/hospital-blog/
    └── run-<sessionId>/
        ├── 1.md ~ 5.md               # 파싱된 경쟁 블로그 본문
        ├── subtopics.json
        ├── seo-morphemes.json
        ├── draft.md                  # 초안 (revision 시 draft-v2.md, draft-v3.md)
        ├── medical-law-audit.json    # 의료법 검수 결과 (veto 가능)
        ├── seo-qa.json               # SEO 구조 검수 결과
        ├── readability-trust.json    # 가독성/신뢰감 검수 결과
        └── final-report.md           # 편집장 최종 리포트 (APPROVE/NO-GO)
```

---

## 🧪 기술 스택 결정

### 스크래핑
| 후보 | 장점 | 단점 | 선정 |
|------|------|------|------|
| **Playwright** | JS 렌더링 지원, Next.js 프로젝트와 잘 맞음 | 무거움 | ✅ 기본 |
| Naver OpenAPI 공식 | 안정적, robots.txt 걱정 없음 | API 키 필요, "블로그탭" 정렬이 검색 결과와 다름 | ⚠️ 보조 |
| fetch + cheerio | 가벼움 | Naver는 CSR, 필수 데이터 누락 가능 | ❌ |

→ **Playwright 기본, 필요 시 Naver OpenAPI로 보강**

### 한글 형태소 분석
| 후보 | 장점 | 단점 | 선정 |
|------|------|------|------|
| **mecab-ko (wasm)** | 정확도 최고 | Windows 네이티브 빌드 어려움, wasm은 실험적 | ⚠️ 검증 필요 |
| **@xenova/transformers (Korean BERT)** | pure JS, Windows OK | 모델 다운로드 용량 큼 | ⚠️ |
| **LLM 기반 (Claude API 직접 호출)** | 설치 불필요, 정확도 우수 | 비용 발생 | ✅ 우선 적용 |
| hangul-js | 초경량 | 형태소 분석 아님 (자모 분리용) | ❌ |

→ **MVP는 Claude API (sonnet) 기반 형태소 분석**, Phase 2에서 mecab-ko wasm 교체 검토
→ **근거 3-source cross-validation** 필요 (Design 단계에서 수행):
1. Context7 — `@xenova/transformers` 공식 문서
2. WebSearch — mecab-ko-wasm GitHub 이슈 (Windows 호환성)
3. 실제 테스트 스크립트로 벤치마크

### 프론트엔드
- 현재 Next.js App Router 유지
- `/app/hospital-blog/page.tsx` 신규 라우트
- 진행 상황 스트리밍: SSE (Server-Sent Events) 또는 Next.js `streamUI`

---

## ⚖️ 컴플라이언스 체크리스트

### 네이버 스크래핑 준법
- [ ] `robots.txt` 확인 (`https://search.naver.com/robots.txt`)
- [ ] User-Agent 명시: `HospitalBlogBot/1.0 (+contact@example.com)`
- [ ] 요청 간격 1초 이상
- [ ] robots.txt Disallow 시 → Naver OpenAPI로 전환
- [ ] 본문 원문 저장 시 저작권 문제 → **분석 후 파기**, 최종 결과물에는 원문 문장 직접 복사 금지

### 의료광고법 (의료법 제56조)
- [ ] 과대·허위 광고 금지
- [ ] 비급여 진료비 표시 관련 별도 규정 준수
- [ ] 치료 효과 보장 문구 금지
- [ ] 환자 유인·알선 표현 금지
- [ ] Before/After 사진 언급 시 부작용 고지 필수
- [ ] quality-reviewer 에이전트가 자동 검증

---

## 📅 구현 로드맵 (7일)

| Day | Phase | 작업 | 담당 |
|-----|-------|------|------|
| 1 | Plan v1 (완료) | 최초 플랜, 10 서브에이전트 설계 | (완료) |
| 1.5 | Plan v2 | 공식 가이드 준수 구조 1차 전환 | (완료) |
| 1.6 | **Plan v2.1 (이 문서)** | **팀장 에이전트 복구 (judgment-only), cto-orchestrator 삭제, 총 9 서브에이전트로 확정** | (현재) |
| 2 | Design | (1) `.claude/agents/editor-in-chief.md` 리팩토링 — `tools`에서 `Agent(...)` 제거, judgment-only 프롬프트 작성 (2) `.claude/agents/cto-orchestrator.md` 삭제 (3) `.claude/skills/hospital-blog/SKILL.md` 본문 작성 (4) 8 worker 에이전트 프롬프트 상세 검토 (5) 3-source 교차검증 (Context7 + WebSearch + GitHub) | design-validator |
| 3 | Do (Scripts) | `naver-scrape.mjs`, `parse-blog.mjs`, `korean-morpheme.mjs` 구현·검증 | - |
| 4 | Do (9 Subagents) | 9개 서브에이전트 개별 smoke test (worker 8 + judge 1) | - |
| 5 | Do (Skill) | `/hospital-blog` SKILL.md + 4개 playbook 문서 완성, main 대화에서 end-to-end 드라이런 (revision loop 포함) | - |
| 6 | Do (API + UI) | `/api/hospital-blog/run` + `/app/hospital-blog/page.tsx` + SSE 진행바 | frontend-architect |
| 7 | Check + Act | Gap 분석, 의료법 에지 케이스, revision-loop 수렴 테스트, completion report | gap-detector → report-generator |

---

## ✅ 완료 기준 (Definition of Done)

1. 사용자가 `/hospital-blog 강남 임플란트` 실행 시 15분 내 `.bkit/runtime/hospital-blog/run-*/final-report.md` 생성
2. **editor-in-chief가 APPROVE를 내린 draft**만 최종 출력으로 인정
3. `medical-law-audit.json`의 `passed: true` 필수 — 위반 1건이라도 있으면 DoD 불충족
4. `seo-qa.json`의 score >= 70
5. `readability-trust.json`의 overall_score >= 75 AND 4개 차원 모두 >= 65
6. 상위 20개 SEO 형태소 중 15개 이상 자연 포함
7. 공통 소주제 3개 이상이 H2로 반영됨
8. editor-in-chief의 editorial commentary가 final-report.md에 2~3문단 포함
9. Revision cycle이 2회 이내에 수렴 (3회째 진입 시 NO-GO 보고)
10. Gap 분석 매치율 90% 이상
11. UI에서 파이프라인 실행 + 검수 3종 + 편집장 판단 단계가 실시간으로 표시됨

---

## 🚨 리스크 & 대응

| 리스크 | 가능성 | 영향 | 대응 |
|-------|-------|------|------|
| 네이버 HTML 구조 변경 | 높음 | 스크래퍼 고장 | E2E 테스트 + 셀렉터 외부화 (JSON 설정) |
| Naver IP 차단 | 중 | 전체 기능 마비 | 요청 간격 + 프록시 로테이션 준비 + OpenAPI 폴백 |
| 형태소 분석 라이브러리 Windows 미지원 | 중 | 분석 품질 저하 | MVP는 LLM 기반, Phase 2 전환 |
| 의료광고법 위반 발생 | 낮음 | 법적 리스크 | quality-reviewer 필수 통과 + 인간 최종 리뷰 단계 |
| 저작권 (원문 인용) | 중 | 법적 리스크 | 원문은 runtime에만 저장, 생성물에는 직접 복사 금지 |

---

## 📚 참고 자료

- [Claude Code Skills 공식 가이드](https://code.claude.com/docs/en/skills) — SKILL.md 구조, 프론트매터, `$ARGUMENTS` 치환
- [Claude Code Sub-agents 공식 가이드](https://code.claude.com/docs/en/sub-agents) — 에이전트 설계, `tools: Agent(...)` 화이트리스트, 모델 선택
- [Agent Skills Open Standard](https://agentskills.io) — 스킬 상호호환 표준
- 의료법 제56조 (의료광고의 금지 등)
- 네이버 검색 API: https://developers.naver.com/docs/serviceapi/search/blog/blog.md

---

## 🔜 다음 단계

```
/pdca design hospital-blog-auto
```

Design 단계에서는:
1. **v2.1 마이그레이션 태스크 (우선순위 최상)**
   - `.claude/agents/editor-in-chief.md` 리팩토링
     - `tools: Read, Write, TodoWrite, Glob` 로 변경 (Agent 툴 제거)
     - 프롬프트를 judgment-only로 재작성 (본 플랜의 섹션 9 참조)
     - description에 "Use proactively after all three review agents complete" 명시
   - `git rm .claude/agents/cto-orchestrator.md` — 오케스트레이션은 Skill 본문이 담당
   - `.claude/skills/hospital-blog/pipeline-playbook.md` 작성 — cto-orchestrator 프롬프트 중 참고할 파이프라인 순서를 발췌
   - `.claude/skills/hospital-blog/SKILL.md` 작성 (본 플랜의 v2.1 명세 반영)
2. 8 worker + 1 judge (editor-in-chief) 서브에이전트 프롬프트 개별 검토 — **단일 책임 + 최소 도구** 원칙 재확인
3. `scripts/*.mjs` 함수 시그니처 및 입출력 타입 정의
4. 3-source cross-validation (Context7 + WebSearch + GitHub) — 형태소 분석 라이브러리 최종 확정
5. UI 와이어프레임 (app/hospital-blog/page.tsx)
6. SSE 프로토콜 정의 (이벤트 타입, 페이로드)
