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
    
    // Extract text using document
    const text = dom.window.document.body ? dom.window.document.body.textContent : '';
    console.log('Body text exists:', !!text);
    console.log('Text length:', text.length);
    
    if (text) {
      console.log('First 800 chars:');
      console.log(text.substring(0, 800));
    }
    
    // Check for content containers
    const doc = dom.window.document;
    console.log('\nChecking content markers:');
    console.log('Has div with class "se-main-container":', !!doc.querySelector('[class*="se-main-container"]'));
    console.log('Has div with class "post":', !!doc.querySelector('[class*="post"]'));
    console.log('Has div with id "postList":', !!doc.querySelector('#postList'));
    console.log('Has class "article":', !!doc.querySelector('[class*="article"]'));
    
    // Look for any divs with significant content
    const divs = doc.querySelectorAll('div');
    console.log('Total divs:', divs.length);
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
