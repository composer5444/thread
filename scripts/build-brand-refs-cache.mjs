#!/usr/bin/env node
/**
 * build-brand-refs-cache.mjs
 *
 * Post-processes the per-writer _raw.json files in _brand-refs-cache/
 * into individual markdown files + _tone-profile.md + _personas.json.
 *
 * Run after the raw posts have been collected via fetch-naver-post.mjs.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CACHE_DIR = 'c:/Users/SAMSUNG/Desktop/thread/.bkit/runtime/hospital-blog/_brand-refs-cache';

const WRITERS = [
  { name: '고혜수', blogId: 'sdhumanhs', specialty: '색소, 홍조, 여드름' },
  { name: '김지훈', blogId: 'dermatalk_12', specialty: '민감성 피부, 여드름, 흉터' },
  { name: '인승균', blogId: 'sdhumanskin', specialty: '흉터, 홍조' },
  { name: '신요섭', blogId: 'yosup0320', specialty: '주름, 볼륨치료' }
];

function analyzeTone(combinedText) {
  const sentences = combinedText
    .split(/(?<=[.!?。])\s+|\n{2,}/)
    .map(s => s.trim())
    .filter(s => s.length >= 5 && /[가-힣]/.test(s));
  const totalSentences = sentences.length;
  if (totalSentences === 0) return null;

  const koreanCharCount = sentences.reduce((sum, s) => sum + (s.match(/[가-힣]/g) || []).length, 0);
  const avgSentenceLen = Math.round(koreanCharCount / totalSentences);

  const count = (re) => sentences.filter(s => re.test(s)).length;
  const endings = {
    haeyo: count(/해요[.!?]?\s*$/) + count(/에요[.!?]?\s*$/) + count(/예요[.!?]?\s*$/),
    hamnida: count(/합니다[.!?]?\s*$/) + count(/입니다[.!?]?\s*$/) + count(/됩니다[.!?]?\s*$/) + count(/습니다[.!?]?\s*$/),
    hajyo: count(/하죠[.!?]?\s*$/) + count(/이죠[.!?]?\s*$/) + count(/되죠[.!?]?\s*$/) + count(/있죠[.!?]?\s*$/),
  };
  const totalEndings = endings.haeyo + endings.hamnida + endings.hajyo || 1;
  const pct = (n) => Math.round((n / totalEndings) * 100);
  const endingDistribution = {
    '~해요/~예요': pct(endings.haeyo),
    '~합니다/~입니다': pct(endings.hamnida),
    '~하죠/~이죠': pct(endings.hajyo)
  };

  const paragraphs = combinedText.split(/\n{2,}/).map(p => p.trim()).filter(p => p.length > 0);
  const singleSentenceParagraphs = paragraphs.filter(p => {
    const sCount = (p.match(/[.!?。]/g) || []).length;
    return sCount <= 1;
  }).length;
  const singleSentenceRatio = paragraphs.length > 0 ? Math.round((singleSentenceParagraphs / paragraphs.length) * 100) : 0;

  return {
    totalSentences,
    avgSentenceLen,
    endingDistribution,
    singleSentenceRatio,
    paragraphCount: paragraphs.length
  };
}

function extractPatterns(posts) {
  const openings = posts.map(p => {
    const firstSentences = p.text.split(/(?<=[.!?。])\s+|\n{2,}/).filter(s => s.trim().length >= 10 && /[가-힣]/.test(s));
    return firstSentences[0]?.trim().slice(0, 100);
  }).filter(Boolean);

  const closings = posts.map(p => {
    const parts = p.text.split(/\n{2,}/).filter(s => s.trim().length >= 10 && /[가-힣]/.test(s));
    return parts[parts.length - 1]?.trim().slice(0, 100);
  }).filter(Boolean);

  return { openings, closings };
}

function writePostMarkdown(writer, post, index) {
  const writerDir = join(CACHE_DIR, writer.name);
  mkdirSync(writerDir, { recursive: true });
  const filename = `${index + 1}.md`;
  const content = `# ${post.title || '(제목 없음)'}

Writer: ${writer.name}
Specialty: ${writer.specialty}
Blog ID: ${writer.blogId}
LogNo: ${post.logNo}
URL: https://blog.naver.com/${writer.blogId}/${post.logNo}
Length: ${post.length}자
Published: ${post.publishedAt || 'unknown'}
Strategy: ${post.strategy || 'unknown'}

---

${post.text}
`;
  writeFileSync(join(writerDir, filename), content, 'utf8');
  return join(writer.name, filename);
}

function main() {
  const perWriterResults = {};
  let totalPosts = 0;

  for (const writer of WRITERS) {
    const rawPath = join(CACHE_DIR, writer.name, '_raw.json');
    const posts = JSON.parse(readFileSync(rawPath, 'utf8'));
    const successful = posts.filter(p => p.text && p.length >= 500);
    const failed = posts.filter(p => !p.text || p.length < 500);

    const postsMetadata = [];
    successful.forEach((p, i) => {
      writePostMarkdown(writer, p, i);
      postsMetadata.push({
        index: i + 1,
        title: p.title,
        logNo: p.logNo,
        url: `https://blog.naver.com/${writer.blogId}/${p.logNo}`,
        chars: p.length,
        publishedAt: p.publishedAt || null
      });
    });

    const combinedText = successful.map(p => p.text).join('\n\n');
    const tone = analyzeTone(combinedText);
    const patterns = extractPatterns(successful);
    const avgChars = successful.length > 0
      ? Math.round(successful.reduce((a, p) => a + p.length, 0) / successful.length)
      : 0;

    perWriterResults[writer.name] = {
      specialty: writer.specialty,
      blogId: writer.blogId,
      posts: postsMetadata,
      failed_posts: failed.map(p => ({ logNo: p.logNo, error: p.error || 'short-content' })),
      avgChars,
      tone,
      patterns
    };
    totalPosts += successful.length;
  }

  const personasJson = {
    collected_at: new Date().toISOString(),
    total_posts: totalPosts,
    writers: Object.fromEntries(
      Object.entries(perWriterResults).map(([name, r]) => [
        name,
        {
          specialty: r.specialty,
          blogId: r.blogId,
          posts: r.posts,
          failed_posts: r.failed_posts
        }
      ])
    )
  };
  writeFileSync(join(CACHE_DIR, '_personas.json'), JSON.stringify(personasJson, null, 2), 'utf8');

  let md = `# 휴먼피부과 송도 — 브랜드 페르소나 톤 프로파일

생성 시각: ${new Date().toISOString()}
수집 포스트: ${totalPosts}편 (writer ${WRITERS.length}명)

> 이 파일은 \`brand-blog-writer\`가 Chain ②에서 **우선적으로 읽는 primary style source**입니다.
> 원고의 키워드/주제와 궁합이 가장 좋은 페르소나를 선택한 뒤, 해당 원장의 어투 분포·문장 길이·오프닝/마무리 패턴을 내재화하세요.

---
`;

  for (const writer of WRITERS) {
    const r = perWriterResults[writer.name];
    if (!r.tone) {
      md += `\n## ${writer.name} 원장 (${r.specialty})\n\n수집 실패 (posts=${r.posts.length}). 폴백 필요.\n\n---\n`;
      continue;
    }
    md += `\n## ${writer.name} 원장 (${r.specialty})\n`;
    md += `수집 포스트: ${r.posts.length}편 / 평균 ${r.avgChars}자\n\n`;
    md += `**어투 분포**: \n`;
    for (const [k, v] of Object.entries(r.tone.endingDistribution)) {
      md += `- ${k}: ${v}%\n`;
    }
    md += `\n**문장 길이**: 평균 ${r.tone.avgSentenceLen}자 (한국어 기준)\n`;
    md += `**한 문장 한 단락 비율**: ${r.tone.singleSentenceRatio}%\n\n`;
    md += `**오프닝 패턴**:\n`;
    for (const o of r.patterns.openings) md += `- "${o}"\n`;
    md += `\n**마무리 패턴**:\n`;
    for (const c of r.patterns.closings) md += `- "${c}"\n`;
    md += `\n---\n`;
  }

  // 공통 브랜드 톤 (aggregate)
  const allTones = Object.values(perWriterResults).filter(r => r.tone);
  if (allTones.length > 0) {
    const avgLen = Math.round(allTones.reduce((a, r) => a + r.tone.avgSentenceLen, 0) / allTones.length);
    const avgSingle = Math.round(allTones.reduce((a, r) => a + r.tone.singleSentenceRatio, 0) / allTones.length);
    md += `\n## 공통 브랜드 톤 (전체 ${allTones.length}명 writer 공통점)\n\n`;
    md += `- 평균 문장 길이 약 **${avgLen}자** 수준, 한 문장 한 단락 비율 약 **${avgSingle}%**\n`;
    md += `- 존댓말 일관. '~합니다'와 '~해요' 혼용. 반말 전환 없음\n`;
    md += `- "안녕하세요. 휴먼피부과의원 송도점의 ... 입니다"로 시작하는 인사 블록이 정형화되어 있음\n`;
    md += `- 환자 고민 인용구로 도입부 훅 구성, 일상 비유·Q&A·사례 서술 적극 활용\n`;
    md += `- 하단에 문의 창구 + 의료법 준수 고지 고정 포맷\n`;
  }

  writeFileSync(join(CACHE_DIR, '_tone-profile.md'), md, 'utf8');

  console.log(`\nBuild complete.`);
  console.log(`Cache dir: ${CACHE_DIR}`);
  console.log(`Total posts: ${totalPosts}`);
  for (const w of WRITERS) {
    const r = perWriterResults[w.name];
    console.log(`  ${w.name} (${r.specialty}): ${r.posts.length}편 / 평균 ${r.avgChars}자 / 문장 ${r.tone?.avgSentenceLen || '-'}자`);
  }
}

main();
