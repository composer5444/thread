import { JSDOM } from 'jsdom';

async function testFetch() {
  const url = "https://blog.naver.com/rkddydtj91549";
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const html = await response.text();
    const dom = new JSDOM(html);
    const { document } = dom.window;
    
    // Find iframes
    const iframes = document.querySelectorAll('iframe');
    console.log('Found iframes:', iframes.length);
    
    for (let i = 0; i < iframes.length; i++) {
      const iframe = iframes[i];
      const src = iframe.getAttribute('src');
      const id = iframe.getAttribute('id');
      const name = iframe.getAttribute('name');
      
      console.log(`\n[${i}] iframe ${id}:`);
      console.log('  src:', src);
      console.log('  name:', name);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
