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
    console.log('Status:', response.status);
    console.log('HTML length:', html.length);
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    
    // Look for content containers
    console.log('\nChecking selectors:');
    console.log('se-main-container:', !!doc.querySelector('[class*="se-main-container"]'));
    console.log('post_area:', !!doc.querySelector('[class*="post_area"]'));
    console.log('data-container:', !!doc.querySelector('[data-container="true"]'));
    console.log('article:', !!doc.querySelector('article'));
    
    // List all major divs with classes
    const divs = Array.from(doc.querySelectorAll('div[class]')).slice(0, 10);
    console.log('\nFirst 10 divs with classes:');
    divs.forEach((div, i) => {
      console.log(`  [${i}] class="${div.className}"`);
    });
    
    // Try to find any element with text content
    const body = doc.body;
    if (body) {
      const text = body.textContent;
      console.log('\nBody text length:', text.length);
      console.log('First 500 chars:');
      console.log(text.substring(0, 500));
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
