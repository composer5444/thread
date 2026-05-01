import { readFileSync } from 'fs';

const html = readFileSync('naver_response.html', 'utf-8');

// Extract blog post URLs
const urlMatches = html.match(/href=\"https:\/\/blog\.naver\.com\/[^\"]+\/\d+\"/gi);
const urls = new Set();

if (urlMatches) {
  urlMatches.forEach(match => {
    const url = match.replace('href="', '').replace('"', '');
    urls.add(url);
  });
}

const urlArray = Array.from(urls).slice(0, 5);
console.log(`Found ${urlArray.length} blog posts`);

const results = [];

urlArray.forEach((postUrl, index) => {
  // Find the section containing this URL in the HTML
  const urlIdx = html.indexOf(postUrl);
  if (urlIdx < 0) return;

  const startIdx = Math.max(0, urlIdx - 3000);
  const endIdx = Math.min(html.length, urlIdx + 2000);
  const context = html.substring(startIdx, endIdx);

  // Extract title - look backward from URL for span text containing title
  let title = 'Unknown';
  let author = 'Unknown';
  let snippet = '';

  // Try to find title in spans near the URL
  const titleMatch = context.match(/<span[^>]*class="[^"]*ellipsis[^"]*"[^>]*>([^<]{5,200})<\/span>/);
  if (titleMatch) {
    title = titleMatch[1].trim();
  }

  // Try alternative title pattern
  if (title === 'Unknown') {
    const altTitleMatch = context.match(/<a[^>]*href="https:\/\/blog\.naver\.com\/[^"]+\/\d+"[^>]*>([\s\S]{5,200}?)<\/a>/);
    if (altTitleMatch) {
      title = altTitleMatch[1].replace(/<[^>]*>/g, '').trim();
    }
  }

  // Extract author - look for profile name near the URL
  const authorMatch = context.match(/>[건-힣a-zA-Z0-9_\-]+<\/span><\/a><\/span><\/div><div[^>]*class="[^"]*profile-info-subtexts/);
  if (authorMatch) {
    const nameMatch = context.match(/>([건-힣a-zA-Z0-9_\-]+)<\/span><\/a><\/span><\/div><div[^>]*class="[^"]*profile-info-subtexts/);
    if (nameMatch) {
      author = nameMatch[1].trim();
    }
  }

  // Alternative: look for blog name before URL
  if (author === 'Unknown') {
    const blogNameMatch = context.match(/<span[^>]*>([^<]{2,50})<\/span><\/a><\/span><\/div><div[^>]*profile-info-subtexts/);
    if (blogNameMatch) {
      author = blogNameMatch[1].trim();
    }
  }

  results.push({
    rank: index + 1,
    title: title,
    url: postUrl,
    author: author,
    snippet: snippet
  });
});

console.log('\nExtracted results:');
results.forEach(r => {
  console.log(`\n${r.rank}. ${r.title}`);
  console.log(`   Author: ${r.author}`);
  console.log(`   URL: ${r.url}`);
});

process.stdout.write(JSON.stringify(results, null, 2));
