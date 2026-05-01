import { JSDOM } from 'jsdom';

async function testFetch() {
  const blogId = "liftingyou";
  const iframeUrl = `https://blog.naver.com/PostList.naver?blogId=${blogId}&widgetTypeCall=true&categoryNo=13&noTrackingCode=true&directAccess=true`;
  
  try {
    const response = await fetch(iframeUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const html = await response.text();
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    
    // Try to find the actual post content within post-area
    let container = doc.querySelector('.post-area');
    
    // Look for content divs within
    const innerDivs = container.querySelectorAll('[class*="se-main-container"], [class*="se_blog_text"], [class*="se-section"]');
    console.log('Inner containers found:', innerDivs.length);
    
    if (innerDivs.length > 0) {
      for (let i = 0; i < Math.min(3, innerDivs.length); i++) {
        const div = innerDivs[i];
        const text = div.textContent.trim();
        console.log(`\n[${i}] ${div.className}`);
        console.log('  text length:', text.length);
        console.log('  first 300 chars:', text.substring(0, 300));
      }
    } else {
      // Try to extract just the article/post content
      const styles = container.querySelectorAll('style');
      console.log('Found style tags to remove:', styles.length);
      
      // Clone and remove styles
      const cloned = container.cloneNode(true);
      cloned.querySelectorAll('style, script, .u_cbox, [class*="comment"], [class*="cbox"]').forEach(el => {
        try { el.remove(); } catch(e) {}
      });
      
      const text = cloned.textContent.trim();
      console.log('\nAfter cleaning:');
      console.log('  text length:', text.length);
      console.log('  first 600 chars:');
      console.log(text.substring(0, 600));
      
      const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
      const matches = text.match(koreanRegex) || [];
      console.log('  Korean chars:', matches.length);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
