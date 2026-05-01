import https from 'https';
import { writeFileSync } from 'fs';

const keyword = process.argv[2] || '매탄동한의원';
const outputPath = process.argv[3] || './urls.json';

// URL encode the keyword
const encodedKeyword = encodeURIComponent(keyword);
const url = `https://search.naver.com/search.naver?where=blog&query=${encodedKeyword}`;

console.log(`Fetching: ${url}`);

https.get(url, {
  headers: {
    'User-Agent': 'HospitalBlogBot/1.0 (+contact@example.com)',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8'
  }
}, (res) => {
  let html = '';

  res.on('data', (chunk) => {
    html += chunk;
  });

  res.on('end', () => {
    try {
      const results = parseNaverBlogResults(html);

      if (results.length === 0) {
        console.error('No blog posts found');
        process.exit(1);
      }

      console.log(`Found ${results.length} blog posts`);
      writeFileSync(outputPath, JSON.stringify(results, null, 2));
      console.log(`Results written to: ${outputPath}`);
    } catch (err) {
      console.error('Parse error:', err.message);
      process.exit(1);
    }
  });
}).on('error', (err) => {
  console.error('HTTP error:', err.message);
  process.exit(1);
});

function parseNaverBlogResults(html) {
  const results = [];

  // Pattern 1: Look for blog post containers with class 'sh_blog_top'
  const blogTopRegex = /<div[^>]*class="[^"]*sh_blog_top[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/li>/g;

  // Pattern 2: Look for individual blog result items
  const blogItemRegex = /<li[^>]*class="[^"]*bx[^"]*"[^>]*>([\s\S]*?)<\/li>/g;

  let match;
  let rank = 1;

  // Try first pattern
  while ((match = blogTopRegex.exec(html)) && rank <= 5) {
    const itemHtml = match[1];
    const blogItem = parseNaverBlogItem(itemHtml, rank);
    if (blogItem) {
      results.push(blogItem);
      rank++;
    }
  }

  // If we got results from pattern 1, return them
  if (results.length > 0) {
    return results;
  }

  // Try second pattern if first didn't work
  while ((match = blogItemRegex.exec(html)) && rank <= 5) {
    const itemHtml = match[1];
    const blogItem = parseNaverBlogItem(itemHtml, rank);
    if (blogItem) {
      results.push(blogItem);
      rank++;
    }
  }

  // If still no results, try a more general approach
  if (results.length === 0) {
    const generalRegex = /<div[^>]*class="[^"]*title_area[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
    while ((match = generalRegex.exec(html)) && rank <= 5) {
      const titleMatch = match[1].match(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/);
      if (titleMatch) {
        results.push({
          rank: rank,
          title: cleanText(titleMatch[2]),
          url: titleMatch[1],
          author: 'Unknown',
          snippet: ''
        });
        rank++;
      }
    }
  }

  return results.slice(0, 5);
}

function parseNaverBlogItem(itemHtml, rank) {
  // Extract title and URL
  const titleRegex = /<a[^>]*href="([^"]*)"[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/a>/;
  const titleMatch = itemHtml.match(titleRegex);

  if (!titleMatch) {
    return null;
  }

  const url = titleMatch[1];
  const title = cleanText(titleMatch[2]);

  // Extract author
  let author = 'Unknown';
  const authorRegex = /<span[^>]*class="[^"]*name[^"]*"[^>]*>([\s\S]*?)<\/span>/;
  const authorMatch = itemHtml.match(authorRegex);
  if (authorMatch) {
    author = cleanText(authorMatch[1]);
  }

  // Extract snippet/preview
  let snippet = '';
  const snippetRegex = /<div[^>]*class="[^"]*dsc[^"]*"[^>]*>([\s\S]*?)<\/div>/;
  const snippetMatch = itemHtml.match(snippetRegex);
  if (snippetMatch) {
    snippet = cleanText(snippetMatch[1]);
  }

  return {
    rank: rank,
    title: title,
    url: url,
    author: author,
    snippet: snippet
  };
}

function cleanText(text) {
  return text
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim();
}
