#!/usr/bin/env node
/**
 * fetch-naver-post.mjs
 *
 * Fetches a single Naver blog post body via the PostView.naver iframe URL
 * (which returns HTML without requiring an authenticated session) and
 * extracts the SmartEditor main container using depth-balanced div matching.
 *
 * Usage:
 *   node scripts/fetch-naver-post.mjs <blogId> <logNo>
 *   node scripts/fetch-naver-post.mjs --json '[{"blogId":"x","logNo":"y"}, ...]'
 *
 * Output: JSON on stdout with { blogId, logNo, title, text, length, strategy }
 */

async function fetchPost(blogId, logNo) {
  const url = `https://blog.naver.com/PostView.naver?blogId=${blogId}&logNo=${logNo}&redirect=Dlog&widgetTypeCall=true&directAccess=false`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
      'Referer': 'https://blog.naver.com/'
    },
    redirect: 'follow'
  });
  if (!res.ok) {
    return { blogId, logNo, error: `HTTP ${res.status}`, strategy: 'http-error' };
  }
  const html = await res.text();
  const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/);
  const publishDateMatch = html.match(/<meta property="og:published_time"[^>]+content="([^"]+)"/);
  const title = titleMatch?.[1];

  const startIdx = html.indexOf('class="se-main-container"');
  if (startIdx === -1) {
    // Fallback: old editor uses postViewArea
    const legacy = html.match(/<div[^>]+id="postViewArea"[^>]*>([\s\S]*?)<\/div>/);
    if (legacy) {
      const text = stripHtml(legacy[1]);
      return { blogId, logNo, title, publishedAt: publishDateMatch?.[1], text, length: text.length, strategy: 'legacy-postViewArea' };
    }
    return { blogId, logNo, title, error: 'no-main-container', strategy: 'none', htmlLength: html.length };
  }

  const fromStart = html.slice(startIdx);
  let depth = 1;
  let i = fromStart.indexOf('>') + 1;
  const contentStart = i;
  while (i < fromStart.length && depth > 0) {
    const nextOpen = fromStart.indexOf('<div', i);
    const nextClose = fromStart.indexOf('</div>', i);
    if (nextClose === -1) break;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth++;
      i = nextOpen + 4;
    } else {
      depth--;
      if (depth === 0) {
        const raw = fromStart.slice(contentStart, nextClose);
        const text = stripHtml(raw);
        return { blogId, logNo, title, publishedAt: publishDateMatch?.[1], text, length: text.length, strategy: 'se-main-container' };
      }
      i = nextClose + 6;
    }
  }
  return { blogId, logNo, title, error: 'unbalanced-divs', strategy: 'unbalanced' };
}

function stripHtml(raw) {
  return raw
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/​/g, '') // zero-width space that Naver SmartEditor injects
    .replace(/ +/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

async function fetchPostList(blogId, count = 3) {
  const url = `https://blog.naver.com/PostList.naver?blogId=${blogId}&categoryNo=0&countPerPage=10`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Accept-Language': 'ko-KR,ko;q=0.9'
    }
  });
  if (!res.ok) return [];
  const html = await res.text();
  const seen = new Set();
  const logNos = [];
  for (const m of html.matchAll(/logNo[\"'\s:=]+(\d{8,12})/g)) {
    // Prefer recent (longer) logNos — archived short ones often fail
    if (!seen.has(m[1]) && m[1].length >= 11) {
      seen.add(m[1]);
      logNos.push(m[1]);
    }
    if (logNos.length >= count) break;
  }
  return logNos;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--json') {
    const list = JSON.parse(args[1]);
    const results = [];
    for (const { blogId, logNo } of list) {
      results.push(await fetchPost(blogId, logNo));
      await new Promise(r => setTimeout(r, 400));
    }
    console.log(JSON.stringify(results, null, 2));
    return;
  }
  if (args[0] === '--list') {
    const blogId = args[1];
    const count = parseInt(args[2] || '3', 10);
    const logNos = await fetchPostList(blogId, count);
    console.log(JSON.stringify(logNos));
    return;
  }
  const [blogId, logNo] = args;
  if (!blogId || !logNo) {
    console.error('Usage: node fetch-naver-post.mjs <blogId> <logNo>');
    console.error('       node fetch-naver-post.mjs --list <blogId> [count]');
    console.error('       node fetch-naver-post.mjs --json \'[{"blogId":"x","logNo":"y"}]\'');
    process.exit(1);
  }
  const result = await fetchPost(blogId, logNo);
  console.log(JSON.stringify(result, null, 2));
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
