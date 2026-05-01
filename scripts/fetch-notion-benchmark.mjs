#!/usr/bin/env node
// Walks the Notion benchmark library and collects Naver blog URLs grouped by category.
//
// Benchmark library root:
//   https://steep-chinchilla-c5e.notion.site/1c3b841e4868809cb779dfd114d5fcda
//   ID: 1c3b841e-4868-809c-b779-dfd114d5fcda
//
// Library structure:
//   Root → headers (1. 웰니스, 2. 전문직, ...) → sub_header (e.g. 병의원, 약국) → sub_sub_header (치과, 피부과) → bulleted_list (name : URL)
//
// Usage:
//   node scripts/fetch-notion-benchmark.mjs <section> [--sub <subsection>] [--out <dir>] [--max <N>]
//
// Examples:
//   node scripts/fetch-notion-benchmark.mjs "1. 웰니스" --sub "병의원" --max 20
//   node scripts/fetch-notion-benchmark.mjs "3. 교육" --max 15 --out .bkit/runtime/hospital-blog/run-<ts>/2-references/benchmark
//
// Output:
//   <out>/_urls.json  — { section, subsection, fetched_at, count, items: [{ rank, label, url, path }] }
//
// Note: this script only collects URLs. Downstream content-parser agent fetches the actual blog HTML.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const BENCHMARK_ROOT_ID = '1c3b841e-4868-809c-b779-dfd114d5fcda';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/fetch-notion-benchmark.mjs <section> [--sub <sub>] [--out <dir>] [--max <N>]');
  process.exit(2);
}

const section = args[0];
let subsection = null;
let outDir = 'scripts/notion-benchmark-urls';
let max = 20;
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--sub') subsection = args[++i];
  else if (args[i] === '--out') outDir = args[++i];
  else if (args[i] === '--max') max = Number(args[++i]);
}

const flat = (t) =>
  Array.isArray(t) ? t.map((s) => (Array.isArray(s) ? s[0] ?? '' : '')).join('') : '';
const getBlock = (bmap, id) => bmap[id]?.value?.value ?? bmap[id]?.value;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunkCache = new Map();

async function loadChunk(pageId) {
  if (chunkCache.has(pageId)) return chunkCache.get(pageId);
  const res = await fetch('https://www.notion.so/api/v3/loadPageChunk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({
      pageId,
      limit: 100,
      cursor: { stack: [] },
      chunkNumber: 0,
      verticalColumns: false,
    }),
  });
  if (!res.ok) throw new Error(`loadPageChunk ${pageId}: ${res.status}`);
  const json = await res.json();
  chunkCache.set(pageId, json);
  await sleep(80); // courtesy delay
  return json;
}

const URL_RE = /https?:\/\/[^\s)]+/;

async function getChildrenWithContent(blockId) {
  // Returns the children array for a block, loading fresh chunks when necessary
  // Returns [{ id, block, bmap }, ...]
  const chunk = await loadChunk(blockId);
  let bmap = chunk.recordMap?.block ?? {};
  let block = getBlock(bmap, blockId);
  if (!block) return [];
  const children = [];
  for (const cid of block.content ?? []) {
    let child = getBlock(bmap, cid);
    let childBmap = bmap;
    if (!child) {
      // Fetch the missing child directly
      const sub = await loadChunk(cid);
      childBmap = sub.recordMap?.block ?? {};
      child = getBlock(childBmap, cid);
    }
    if (child) children.push({ id: cid, block: child, bmap: childBmap });
  }
  return children;
}

async function collectUrls({ blockId, scope, path: curPath, category, acc }) {
  // scope: 'section' | 'subsection' | 'inside'
  //   - 'section': we're at the root, only descend into headers matching `section`
  //   - 'subsection': we're inside matched section, only descend into sub_headers matching `subsection` (if specified); also into sub_sub_headers and bullets
  //   - 'inside': we've matched the target; collect everything
  const children = await getChildrenWithContent(blockId);

  for (const { id, block } of children) {
    const title = flat(block.properties?.title);
    const type = block.type;

    if (type === 'header') {
      if (scope === 'section') {
        if (!section || title.includes(section)) {
          await collectUrls({
            blockId: id,
            scope: subsection ? 'subsection' : 'inside',
            path: [...curPath, title],
            category,
            acc,
          });
        }
      } else {
        // deeper header — treat as inside
        await collectUrls({ blockId: id, scope: 'inside', path: [...curPath, title], category, acc });
      }
    } else if (type === 'sub_header') {
      if (scope === 'subsection') {
        if (!subsection || title.includes(subsection)) {
          await collectUrls({
            blockId: id,
            scope: 'inside',
            path: [...curPath, title],
            category: title,
            acc,
          });
        }
      } else if (scope === 'inside') {
        await collectUrls({ blockId: id, scope: 'inside', path: [...curPath, title], category: title, acc });
      }
    } else if (type === 'sub_sub_header') {
      const newCategory = title;
      if (scope === 'inside' || scope === 'subsection') {
        await collectUrls({
          blockId: id,
          scope: 'inside',
          path: [...curPath, title],
          category: newCategory,
          acc,
        });
      }
    } else if ((type === 'bulleted_list' || type === 'numbered_list') && scope === 'inside') {
      const m = title.match(URL_RE);
      if (m) {
        const url = m[0];
        const label = title.replace(url, '').replace(/[:\s-]+$/, '').trim();
        acc.push({
          rank: acc.length + 1,
          label: label || category || curPath.at(-1) || 'sample',
          url,
          category: category || curPath.at(-1) || '',
          path: curPath.join(' > '),
        });
      }
    } else if (type === 'text' || type === 'divider' || type === 'to_do') {
      // skip
    }
    // recurse into unknown types with content too
    if ((block.content ?? []).length > 0 && !['header', 'sub_header', 'sub_sub_header', 'bulleted_list', 'numbered_list'].includes(type)) {
      await collectUrls({ blockId: id, scope, path: [...curPath], category, acc });
    }
  }
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  console.log(`Scanning benchmark library for section="${section}"${subsection ? `, subsection="${subsection}"` : ''}`);
  const acc = [];
  await collectUrls({ blockId: BENCHMARK_ROOT_ID, scope: 'section', path: [], category: null, acc });

  const items = acc.slice(0, max);
  const outFile = path.join(outDir, '_urls.json');
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        source: `https://steep-chinchilla-c5e.notion.site/${BENCHMARK_ROOT_ID.replace(/-/g, '')}`,
        section,
        subsection,
        fetched_at: new Date().toISOString(),
        count: items.length,
        total_available: acc.length,
        items,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(`Collected ${acc.length} URL(s); wrote ${items.length} to ${outFile}`);
  if (items.length) {
    console.log('\nPreview (first 5):');
    for (const it of items.slice(0, 5)) {
      console.log(`  #${it.rank} [${it.category}] ${it.label} → ${it.url}`);
    }
  }
  if (items.length === 0) {
    console.error('\n(no URLs found — check section/subsection spelling or widen the scope)');
    process.exit(3);
  }
}

main().catch((err) => {
  console.error('fetch-notion-benchmark failed:', err.message);
  process.exit(1);
});
