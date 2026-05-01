import { JSDOM } from 'jsdom';
import fs from 'fs/promises';
import path from 'path';

const MANIFEST_PATH = '.bkit/runtime/hospital-blog/run-20260417-230442/2-references/benchmark/_urls.json';
const OUTPUT_DIR = '.bkit/runtime/hospital-blog/run-20260417-230442/2-references/benchmark';

async function fetchWithRetry(url, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return await response.text();
    } catch (error) {
      if (attempt === maxRetries) throw error;
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

function getBlogIdFromUrl(url) {
  const match = url.match(/blog\.naver\.com\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

async function extractNaverBlogContent(blogUrl) {
  try {
    const blogId = getBlogIdFromUrl(blogUrl);
    if (!blogId) throw new Error('Could not extract blog ID from URL');
    
    // Try to fetch the blog post list without category constraint
    const iframeUrl = `https://blog.naver.com/PostList.naver?blogId=${blogId}&widgetTypeCall=true&noTrackingCode=true&directAccess=true`;
    const html = await fetchWithRetry(iframeUrl);
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    
    // Look for main content containers
    let mainContainer = doc.querySelector('[class*="se-main-container"]');
    
    if (!mainContainer) {
      mainContainer = doc.querySelector('[class*="post_area"]') ||
                      doc.querySelector('[data-container="true"]') ||
                      doc.querySelector('article');
    }
    
    if (!mainContainer) {
      throw new Error('Could not find content container');
    }
    
    // Clone and clean
    const cloned = mainContainer.cloneNode(true);
    
    // Remove ads, navigation, comments, styling
    const toRemove = cloned.querySelectorAll(
      'script, style, .naver-shopping-summary, .u_cbox, [class*="comment"], [class*="cbox"], [class*="ad"], [class*="sidebar"], nav, footer'
    );
    toRemove.forEach(el => {
      try { el.remove(); } catch(e) {}
    });
    
    let text = cloned.textContent.trim();
    
    // Remove excessive whitespace
    text = text.replace(/\n{4,}/g, '\n\n\n');
    text = text.replace(/ {3,}/g, ' ');
    
    // Remove repeated special characters
    text = text.replace(/(ㅡ){4,}/g, '');
    text = text.replace(/(━){4,}/g, '');
    text = text.replace(/(▶){4,}/g, '');
    text = text.replace(/(-){5,}/g, '');
    
    return text.length > 100 ? text : '';
  } catch (error) {
    console.error(`  Extraction error: ${error.message}`);
    return '';
  }
}

function convertToMarkdown(text) {
  if (!text) return '';
  
  // For now, just preserve the text with basic line preservation
  let lines = text.split('\n');
  let output = [];
  let lastWasEmpty = false;
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    
    // Skip consecutive empty lines
    if (!line) {
      if (!lastWasEmpty) {
        output.push('');
        lastWasEmpty = true;
      }
      continue;
    }
    
    lastWasEmpty = false;
    output.push(line);
  }
  
  return output.join('\n');
}

function hasKoreanContent(text) {
  const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
  const matches = text.match(koreanRegex) || [];
  return matches.length > 30;
}

async function parseBlogs() {
  try {
    const manifestJson = await fs.readFile(MANIFEST_PATH, 'utf8');
    const manifest = JSON.parse(manifestJson);

    const results = {
      status: 'ok',
      parsed: [],
      skipped: [],
    };

    for (const item of manifest.items) {
      const { rank, label, url } = item;
      const outputPath = path.join(OUTPUT_DIR, `${rank}.md`);

      try {
        console.log(`[${rank}] Fetching ${label}...`);
        const rawContent = await extractNaverBlogContent(url);

        if (!rawContent || !hasKoreanContent(rawContent)) {
          results.skipped.push({
            rank,
            label,
            reason: rawContent ? 'insufficient_korean_content' : 'empty_content',
          });

          const placeholder = `# ${label}\nURL: ${url}\nSTATUS: ${rawContent ? 'insufficient content' : 'empty'}\n`;
          await fs.writeFile(outputPath, placeholder, 'utf8');
          console.log(`  -> Skipped (${results.skipped[results.skipped.length - 1].reason})`);
          continue;
        }

        const markdownContent = convertToMarkdown(rawContent);
        const output = `# ${label}\nURL: ${url}\n---\n${markdownContent}\n`;
        await fs.writeFile(outputPath, output, 'utf8');

        const wordCount = markdownContent.split(/\s+/).length;
        const headingCount = (markdownContent.match(/^#+\s/gm) || []).length;

        results.parsed.push({
          rank,
          label,
          path: outputPath,
          wordCount,
          headingCount,
        });

        console.log(`  -> Parsed (${wordCount} words, ${headingCount} headings)`);
      } catch (error) {
        results.skipped.push({
          rank,
          label,
          reason: `error: ${error.message.slice(0, 50)}`,
        });
        console.error(`  x Error: ${error.message}`);

        const placeholder = `# ${label}\nURL: ${url}\nSTATUS: unreachable\n`;
        await fs.writeFile(outputPath, placeholder, 'utf8');
      }
    }

    // Check if degraded
    if (results.skipped.length > 2) {
      results.status = 'degraded';
      results.message = 'less than 3 usable posts';
    }

    console.log('\n---');
    console.log(JSON.stringify(results, null, 2));

    return results;
  } catch (error) {
    console.error('Fatal error:', error.message);
    process.exit(1);
  }
}

parseBlogs();
