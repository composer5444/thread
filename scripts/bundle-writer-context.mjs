#!/usr/bin/env node
/**
 * bundle-writer-context.mjs
 *
 * v3.4 speed optimization: pre-assemble a single writer-context.md so the
 * brand-blog-writer agent only needs ONE file read (instead of 11).
 *
 * Also performs keyword → persona matching using specialty keywords from
 * _personas.json / _tone-profile.md, so the writer doesn't burn tokens on it.
 *
 * Usage:
 *   node scripts/bundle-writer-context.mjs <RUN_DIR>
 *
 * Writes: <RUN_DIR>/writer-context.md
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SPECIALTY_MAP = {
  '고혜수': ['색소', '기미', '잡티', '홍조', '여드름', '피부질환', '아토피', '건선', '두드러기', '사마귀', '대상포진', '피부과'],
  '김지훈': ['민감성', '여드름', '흉터', '트러블', '피부염'],
  '인승균': ['흉터', '홍조', '모공', '여드름흉터'],
  '신요섭': ['HIFU', '리프팅', '주름', '볼륨', '필러', '보톡스', '항노화', '울쎄라', '슈링크', '탄력', '엠페이스', '소프웨이브']
};

function pickPersona(keyword, personas) {
  const k = keyword.toLowerCase();
  let best = null;
  let bestScore = -1;
  for (const writer of Object.keys(personas.writers || {})) {
    const keywords = SPECIALTY_MAP[writer] || [];
    const score = keywords.reduce((s, kw) => s + (k.includes(kw.toLowerCase()) ? kw.length : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = writer;
    }
  }
  return best || Object.keys(personas.writers || {})[0];
}

function readIf(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

function readPostsFor(runDir, writer) {
  const dir = join(runDir, '2-references', 'brand', writer);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter(f => f.endsWith('.md')).sort();
  return files.map(f => ({
    name: f,
    body: readFileSync(join(dir, f), 'utf8')
  }));
}

function main() {
  const runDir = process.argv[2];
  if (!runDir) {
    console.error('Usage: node scripts/bundle-writer-context.mjs <RUN_DIR>');
    process.exit(1);
  }

  const context = readIf(join(runDir, '_context.json'));
  if (!context) {
    console.error('_context.json not found in RUN_DIR');
    process.exit(1);
  }
  const ctx = JSON.parse(context);

  const keyword = ctx.keyword;
  const writerPromptPath = ctx.writer_prompt;

  const keywordResearch = readIf(join(runDir, '1-keyword-research.json'));
  const homepage = readIf(join(runDir, '1-homepage-summary.md'));
  const skeleton = readIf(join(runDir, '2-skeleton.md'));
  const toneProfile = readIf(join(runDir, '2-references/brand/_tone-profile.md'));
  const personasRaw = readIf(join(runDir, '2-references/brand/_personas.json'));
  const writerPrompt = writerPromptPath ? readIf(writerPromptPath) : null;
  const brandProfile = readIf('.bkit/brand/brand-profile.md');

  const personas = personasRaw ? JSON.parse(personasRaw) : { writers: {} };
  const chosenPersona = pickPersona(keyword, personas);
  const personaPosts = readPostsFor(runDir, chosenPersona);
  const personaMeta = personas.writers?.[chosenPersona] || {};

  const lines = [];
  lines.push('# Writer Context Bundle (v3.4)');
  lines.push('');
  lines.push(`Keyword: ${keyword}`);
  lines.push(`Industry: ${ctx.industry}`);
  lines.push(`chosen_persona: **${chosenPersona}**`);
  lines.push(`persona_specialty: ${personaMeta.specialty || '(unknown)'}`);
  lines.push(`persona_blogId: ${personaMeta.blogId || '(unknown)'}`);
  lines.push(`writer_prompt_path: ${writerPromptPath || '(none)'}`);
  lines.push('');
  lines.push('> You are this single persona. Do not introduce, list, or mention any other doctor in the post body.');
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## 1. Keyword research');
  lines.push('');
  lines.push('```json');
  lines.push(keywordResearch || '(missing)');
  lines.push('```');
  lines.push('');
  lines.push('## 2. Homepage summary');
  lines.push('');
  lines.push(homepage || '(missing)');
  lines.push('');
  lines.push('## 3. Skeleton');
  lines.push('');
  lines.push(skeleton || '(missing)');
  lines.push('');
  lines.push('## 4. Brand tone profile');
  lines.push('');
  lines.push(toneProfile || '(missing)');
  lines.push('');
  lines.push(`## 5. Chosen persona sample posts (${chosenPersona}, ${personaPosts.length} posts)`);
  lines.push('');
  for (const p of personaPosts) {
    lines.push(`### ${chosenPersona}/${p.name}`);
    lines.push('');
    lines.push(p.body.slice(0, 4000));
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  lines.push('## 6. Writer prompt (authoritative template)');
  lines.push('');
  lines.push(writerPrompt || '(no writer_prompt specified; use generic fallback)');
  lines.push('');
  lines.push('## 7. Brand profile');
  lines.push('');
  lines.push(brandProfile || '(missing)');
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## Final instruction');
  lines.push('');
  lines.push(`Write the draft to \`${runDir.replace(/\\/g, '/')}/3-draft.md\` in one pass.`);
  lines.push('The only doctor in this post is the chosen persona above. No team blocks.');

  const out = join(runDir, 'writer-context.md');
  writeFileSync(out, lines.join('\n'), 'utf8');
  console.log(JSON.stringify({
    bundled: out,
    chosen_persona: chosenPersona,
    persona_specialty: personaMeta.specialty,
    persona_posts_included: personaPosts.length,
    bytes: Buffer.byteLength(lines.join('\n'), 'utf8')
  }, null, 2));
}

main();
