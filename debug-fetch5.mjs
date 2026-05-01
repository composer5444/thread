import { JSDOM } from 'jsdom';

async function testFetch() {
  const blogId = "rkddydtj91549";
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
    
    // Find the se-main-container
    const mainContainer = doc.querySelector('[class*="se-main-container"]');
    console.log('Found main container:', !!mainContainer);
    
    if (mainContainer) {
      const text = mainContainer.textContent;
      console.log('Container text length:', text.length);
      console.log('First 1000 chars:');
      console.log(text.substring(0, 1000));
      
      // Check for Korean
      const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
      const matches = text.match(koreanRegex) || [];
      console.log('\nKorean chars found:', matches.length);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
