#!/usr/bin/env node
// korean-morpheme.mjs — Lightweight Korean noun frequency analyzer.
// Usage: node scripts/korean-morpheme.mjs "<corpus.txt>" "<output.json>"
//
// This is a pure-JS pragmatic implementation (no native deps, Windows-friendly):
// 1. Extract runs of Hangul syllables (U+AC00 ~ U+D7AF)
// 2. Strip common particles from word endings
// 3. Filter by length (>= 2 chars), stopwords, and numeric units
// 4. Count frequency across the full corpus
// 5. Apply threshold 10; fall back to 5 if nothing qualifies
//
// Not a true morpheme analyzer like mecab-ko but functional for SEO keyword
// extraction in the hospital blog pipeline. Phase 2 can swap in wasm mecab-ko.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const [, , inputPath, outputPath] = process.argv;

if (!inputPath || !outputPath) {
  console.error('Usage: node korean-morpheme.mjs "<corpus.txt>" "<output.json>"');
  process.exit(1);
}

// Common Korean stopwords: generic words and meta-vocab that shouldn't count as SEO targets
const STOPWORDS = new Set([
  // Pronouns / determiners
  "것", "수", "등", "및", "저희", "우리", "이것", "그것", "저것", "이거", "그거", "저거",
  "경우", "때문", "정도", "이번", "다음", "여기", "저기", "거기",
  "누구", "무엇", "어디", "언제", "얼마", "모두", "모든", "전체", "일부", "약간", "조금", "많이",
  // Connectives
  "그리고", "하지만", "그러나", "그래서", "따라서", "또한", "또는", "그런데", "그래도",
  // Polite endings / verbs fragments often extracted
  "입니", "합니", "됩니", "있습", "없습", "해요", "이에", "이거나",
  // Hospital/blog meta
  "병원", "치과", "의원", "클리닉", "원장", "선생님", "블로그", "포스팅", "포스트",
  "이웃", "공감", "댓글", "답글", "방문", "안녕", "하세", "반갑", "감사",
  // Numeric units
  "명", "개", "번", "회", "분", "년", "월", "일", "시간", "미터", "센티", "킬로",
  "원", "달러", "퍼센트", "프로",
  // Generic body words
  "오늘", "내일", "어제", "지금", "요즘", "시작", "마무리", "마지막", "처음",
]);

// Korean particles (josa) — strip from word endings when length allows
// Order matters: longer particles first to avoid partial matches
const PARTICLES = [
  "으로써", "으로서", "에서는", "에서도", "에서부터", "으로는", "으로도",
  "께서는", "에게서", "라고는", "이라고", "으로", "에서", "에게", "한테",
  "부터", "까지", "조차", "마저", "이라도", "라도", "이나", "이며", "이고",
  "라는", "이라는", "보다", "처럼", "같이", "만큼", "대로", "치고",
  "의", "은", "는", "이", "가", "을", "를", "도", "만", "에", "와", "과", "요",
];

function stripParticles(word) {
  for (const p of PARTICLES) {
    if (word.endsWith(p) && word.length > p.length + 1) {
      return word.slice(0, -p.length);
    }
  }
  return word;
}

function isValidNoun(word) {
  if (word.length < 2) return false;
  if (STOPWORDS.has(word)) return false;
  // Reject pure numeric-sounding words
  if (/^[일이삼사오육칠팔구십백천만]+$/.test(word)) return false;
  return true;
}

async function main() {
  await mkdir(dirname(outputPath), { recursive: true });

  const text = await readFile(inputPath, "utf-8");
  const corpusSize = text.length;

  // Extract Hangul runs (ignore Latin, numbers, punctuation)
  const hangulRuns = text.match(/[\uac00-\ud7af]+/g) || [];

  const counts = new Map();
  for (const run of hangulRuns) {
    if (run.length < 2) continue;
    const stripped = stripParticles(run);
    if (!isValidNoun(stripped)) continue;
    counts.set(stripped, (counts.get(stripped) || 0) + 1);
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const totalUnique = sorted.length;

  let threshold = 10;
  let qualifying = sorted.filter(([, c]) => c >= threshold);
  let thresholdLowered = false;

  if (qualifying.length === 0) {
    threshold = 5;
    qualifying = sorted.filter(([, c]) => c >= threshold);
    thresholdLowered = true;
  }

  const output = {
    corpus_size_chars: corpusSize,
    threshold_used: threshold,
    threshold_lowered: thresholdLowered,
    total_unique_nouns: totalUnique,
    qualifying_morphemes: qualifying.slice(0, 50).map(([morpheme, count], i) => ({
      morpheme,
      count,
      pos: "NNG",
      rank: i + 1,
    })),
    excluded_categories: [
      "particles",
      "endings",
      "stopwords",
      "numeric_units",
      "clinic_meta",
    ],
    analyzer: "hangul-regex-v1 (pure JS, no native deps)",
  };

  await writeFile(outputPath, JSON.stringify(output, null, 2), "utf-8");

  const topSummary = qualifying
    .slice(0, 3)
    .map(([m, c]) => `${m}(${c})`)
    .join(", ");

  console.log(
    JSON.stringify({
      status: "ok",
      qualifying_count: qualifying.length,
      threshold,
      threshold_lowered: thresholdLowered,
      top: topSummary,
      output_path: outputPath,
    })
  );
}

main().catch((err) => {
  console.error(
    JSON.stringify({ status: "error", message: err.message, stack: err.stack })
  );
  process.exit(1);
});
