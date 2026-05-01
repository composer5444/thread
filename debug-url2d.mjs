import { JSDOM } from 'jsdom';

async function testFetch() {
  const blogUrl = "https://blog.naver.com/liftingyou";
  
  try {
    const response = await fetch(blogUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const html = await response.text();
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    
    console.log('HTML length:', html.length);
    
    // Check for post links
    const postLinks = doc.querySelectorAll('a[href*="/PostView"]');
    console.log('Post view links found:', postLinks.length);
    
    if (postLinks.length > 0) {
      console.log('First post link:', postLinks[0].href);
    }
    
    // Check for blog list
    const blogTitle = doc.querySelector('title');
    console.log('Blog title:', blogTitle ? blogTitle.textContent : 'none');
    
    // Look for content
    const body = doc.body.textContent;
    console.log('Body text length:', body.length);
    console.log('First 500 chars:');
    console.log(body.substring(0, 500));
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
