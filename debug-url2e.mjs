import { JSDOM } from 'jsdom';

async function testFetch() {
  const blogId = "liftingyou";
  
  // Try without categoryNo
  const urls = [
    `https://blog.naver.com/PostList.naver?blogId=${blogId}&widgetTypeCall=true&noTrackingCode=true&directAccess=true`,
    `https://blog.naver.com/PostView.naver?blogId=${blogId}&logNo=223695836&directAccess=true`,
    `https://blog.naver.com/${blogId}`,
  ];
  
  for (const url of urls) {
    try {
      console.log(`\nTrying: ${url.slice(0, 80)}...`);
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      const html = await response.text();
      const dom = new JSDOM(html);
      const doc = dom.window.document;
      
      // Look for se-main-container
      const container = doc.querySelector('[class*="se-main-container"]');
      if (container) {
        const text = container.textContent.trim();
        console.log(`  Found se-main-container: ${text.length} chars`);
        
        const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
        const matches = text.match(koreanRegex) || [];
        console.log(`  Korean chars: ${matches.length}`);
      } else {
        const postArea = doc.querySelector('.post-area');
        if (postArea) {
          const text = postArea.textContent.trim();
          console.log(`  Found post-area: ${text.length} chars`);
          
          // Try cleaning
          const cloned = postArea.cloneNode(true);
          cloned.querySelectorAll('style, script, .u_cbox, [class*="comment"]').forEach(el => {
            try { el.remove(); } catch(e) {}
          });
          const cleanText = cloned.textContent.trim();
          
          const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
          const matches = cleanText.match(koreanRegex) || [];
          console.log(`  After clean: ${cleanText.length} chars, ${matches.length} Korean chars`);
        } else {
          console.log('  No post-area found');
          
          // Check body
          const body = doc.body.textContent;
          console.log(`  Body text: ${body.length} chars`);
        }
      }
    } catch (error) {
      console.log(`  Error: ${error.message}`);
    }
  }
}

testFetch();
