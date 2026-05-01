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
    
    // Try post-area
    let container = doc.querySelector('.post-area');
    console.log('Found post-area:', !!container);
    
    if (container) {
      let text = container.textContent.trim();
      console.log('post-area text length:', text.length);
      console.log('First 500 chars:');
      console.log(text.substring(0, 500));
      
      // Check for Korean
      const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
      const matches = text.match(koreanRegex) || [];
      console.log('\nKorean chars found:', matches.length);
    } else {
      // Try other containers
      const post = doc.querySelector('.post');
      console.log('\nFound .post:', !!post);
      if (post) {
        const text = post.textContent.trim();
        console.log('post text length:', text.length);
        console.log('First 500 chars:');
        console.log(text.substring(0, 500));
      }
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
