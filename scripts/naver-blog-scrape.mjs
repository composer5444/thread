#!/usr/bin/env node

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isValidBlogPostUrl(url) {
  // Exclude clip pages
  if (url.includes('/clip/')) return false;

  // Exclude redirect/pop-up URLs
  if (url.includes('?Redirect=')) return false;

  // Check for valid blog post patterns:
  // 1. blog.naver.com/{author}/{12+ digit post ID}
  // 2. m.blog.naver.com/{author}/{12+ digit post ID}
  // 3. URLs with PostView.naver in query string

  try {
    const urlObj = new URL(url);

    // Pattern 1 & 2: Check path structure (hostname/author/postId)
    if (urlObj.hostname.includes('blog.naver.com')) {
      const pathParts = urlObj.pathname.split('/').filter(p => p.length > 0);

      // Should have at least author and post ID
      if (pathParts.length >= 2) {
        const lastPart = pathParts[pathParts.length - 1];
        // Post ID should be numeric and at least 12 digits
        if (/^\d{12,}$/.test(lastPart)) {
          return true;
        }
      }
    }

    // Pattern 3: PostView.naver in query
    if (urlObj.pathname.includes('PostView.naver')) {
      return true;
    }

    return false;
  } catch (e) {
    return false;
  }
}

async function scrapeNaverBlog(keyword, outputPath) {
  let browser;
  try {
    // Launch browser
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // Set user agent to identify as a bot
    await page.setUserAgent('HospitalBlogBot/1.0 (+composer5444@gmail.com)');

    // Construct search URL
    const encodedKeyword = encodeURIComponent(keyword);
    const searchUrl = `https://search.naver.com/search.naver?where=blog&query=${encodedKeyword}&sm=tab_jum`;

    console.log(`Fetching: ${searchUrl}`);

    // Navigate to the page with a 30-second timeout
    await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait a bit for JavaScript to render
    await sleep(2000);

    // Extract blog post data - targeting actual blog post URLs
    const results = await page.evaluate(() => {
      const posts = [];
      const processedUrls = new Set();

      // Find all divs that appear to be search result items
      const resultItems = document.querySelectorAll('div.item_wrap, div.view, div[class*="item"]');

      console.log('Found', resultItems.length, 'potential result items');

      resultItems.forEach((item) => {
        if (posts.length >= 5) return;

        // Find all links within this result item
        const links = item.querySelectorAll('a[href*="blog.naver.com"]');

        links.forEach((link) => {
          if (posts.length >= 5) return;

          const url = link.href;
          const text = link.textContent.trim();

          // Skip if URL already processed or text is empty
          if (processedUrls.has(url) || !text || text.length < 3) return;

          // Skip navigation-like texts
          if (text === '내 블로그' || text === '블로그' || text.includes('옵션') ||
              text.includes('초기화') || text.includes('펼치기') || text.includes('접기') ||
              text === '방문') {
            return;
          }

          // CRITICAL: Validate that this is an actual blog post URL, not a clip or homepage
          let isValidPost = false;
          try {
            const urlObj = new URL(url);

            // Check for clip pages (EXCLUDE)
            if (urlObj.pathname.includes('/clip/')) {
              return;
            }

            // Check for redirects (EXCLUDE)
            if (urlObj.search.includes('Redirect=')) {
              return;
            }

            // Valid post patterns:
            // 1. /blog/author/12+digitpostid
            if (urlObj.hostname.includes('blog.naver.com')) {
              const pathParts = urlObj.pathname.split('/').filter(p => p.length > 0);
              if (pathParts.length >= 2) {
                const lastPart = pathParts[pathParts.length - 1];
                if (/^\d{12,}$/.test(lastPart)) {
                  isValidPost = true;
                }
              }
            }

            // 2. PostView.naver in query
            if (urlObj.pathname.includes('PostView.naver')) {
              isValidPost = true;
            }
          } catch (e) {
            return;
          }

          if (!isValidPost) return;

          // Extract snippet from the result item
          let snippet = '';
          const snippetEl = item.querySelector('div.dsc_txt_wrap, .txt_wrap, p[class*="desc"]');
          if (snippetEl) {
            snippet = snippetEl.textContent.trim();
          }

          // Extract author/date info
          let author = '';
          const authorEl = item.querySelector('span.sub_time, span.time, em');
          if (authorEl) {
            author = authorEl.textContent.trim();
          }

          processedUrls.add(url);
          posts.push({
            rank: posts.length + 1,
            title: text,
            url,
            author,
            snippet
          });
        });
      });

      return posts;
    });

    console.log(`Extracted ${results.length} valid blog posts`);

    await browser.close();

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Write results to file
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

    console.log(`Output written to: ${outputPath}`);

    return {
      status: results.length === 5 ? 'ok' : results.length > 0 ? 'partial' : 'no_results',
      count: results.length,
      output_path: outputPath
    };

  } catch (error) {
    console.error('Scraping error:', error.message);
    console.error('Stack:', error.stack);

    if (browser) {
      await browser.close();
    }

    return {
      status: 'error',
      error: error.message,
      output_path: outputPath
    };
  }
}

// Main execution
const keyword = process.argv[2] || '명동피부과';
const outputPath = process.argv[3] || './urls.json';

scrapeNaverBlog(keyword, outputPath).then(result => {
  console.log('\nFinal result:');
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.status === 'error' ? 1 : 0);
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
