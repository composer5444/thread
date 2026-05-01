import { JSDOM } from 'jsdom';

async function testFetch() {
  // Try fetching the blog directly with iframe src
  const blogId = "rkddydtj91549";
  const iframeUrl = `https://blog.naver.com/PostList.naver?blogId=${blogId}&widgetTypeCall=true&categoryNo=13&noTrackingCode=true&directAccess=true`;
  
  try {
    console.log('Fetching iframe URL:', iframeUrl);
    const response = await fetch(iframeUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    console.log('Status:', response.status);
    
    const html = await response.text();
    console.log('HTML length:', html.length);
    console.log('First 1000 chars:');
    console.log(html.substring(0, 1000));
    
    // Try to extract text content
    const dom = new JSDOM(html);
    const { document } = dom.window;
    
    const bodyText = document.body.innerText;
    console.log('\nBody text (first 500 chars):');
    console.log(bodyText.substring(0, 500));
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
