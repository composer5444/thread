import { readFileSync, writeFileSync } from 'fs';

const htmlFile = process.argv[2] || 'naver_response.html';
const outputPath = process.argv[3] || './urls.json';

const html = readFileSync(htmlFile, 'utf-8');

// Extract blog post URLs
const urlMatches = html.match(/href="https:\/\/blog\.naver\.com\/[^"]+\/\d+"/gi);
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
  const urlIdx = html.indexOf(postUrl);
  if (urlIdx < 0) return;

  // Get context around the URL
  const contextStart = Math.max(0, urlIdx - 1500);
  const contextEnd = Math.min(html.length, urlIdx + 3500);
  const context = html.substring(contextStart, contextEnd);

  let title = 'Unknown';
  let author = 'Unknown';
  let snippet = '';

  // Extract title - look for the headline after the post URL
  // Pattern: <span class="...headline..."><mark>...</mark> ...text...</span>
  const titlePattern = /href="https:\/\/blog\.naver\.com\/[^"]+\/\d+"[^>]*>[^<]*<span[^>]*headline[^>]*>([^<]*(?:<mark>[^<]*<\/mark>[^<]*)*)<\/span>/;
  const titleMatch = context.match(titlePattern);
  if (titleMatch) {
    // Remove HTML tags and clean up
    title = titleMatch[1]
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .trim();
  }

  // If title still empty, try alternative pattern
  if (title === 'Unknown' || title.length < 3) {
    const altPattern = /href="https:\/\/blog\.naver\.com\/[^"]+\/\d+"[^>]*>[\s\S]{0,500}?<span[^>]*text-ellipsis[^>]*>[^<]*<mark>([^<]+)<\/mark>[^<]*<\/span>/;
    const altMatch = context.match(altPattern);
    if (altMatch) {
      title = altMatch[1].trim();
    }
  }

  // Extract snippet - look for the descriptive text below headline
  const snippetPattern = /<span class="sds-comps-text sds-comps-text-type-body1[^>]*>([^<]*(?:<mark>[^<]*<\/mark>[^<]*)*)<\/span>/;
  const snippetMatch = context.match(snippetPattern);
  if (snippetMatch) {
    snippet = snippetMatch[1]
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .trim()
      .substring(0, 150);
  }

  // Extract author - look backward from URL for blog name
  const authorPattern = /<span class="sds-comps-text[^>]*ellipsis[^>]*>([^<]+)<\/span><\/a><\/span><\/div><div[^>]*profile-info-subtexts/;
  const authorMatch = context.match(authorPattern);
  if (authorMatch) {
    author = authorMatch[1]
      .replace(/<[^>]*>/g, '')
      .trim();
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
  console.log(`   Snippet: ${r.snippet.substring(0, 80)}...`);
});

// Write results to file
writeFileSync(outputPath, JSON.stringify(results, null, 2));
console.log(`\nResults written to: ${outputPath}`);
