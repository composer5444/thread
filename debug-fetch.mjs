async function testFetch() {
  const url = "https://blog.naver.com/rkddydtj91549";
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    console.log('Status:', response.status);
    console.log('Content-Type:', response.headers.get('content-type'));
    
    const html = await response.text();
    console.log('HTML length:', html.length);
    console.log('First 1000 chars:');
    console.log(html.substring(0, 1000));
    
    // Check for common content markers
    console.log('\n--- Content Markers ---');
    console.log('Has se-main-container:', html.includes('se-main-container'));
    console.log('Has BlogViewArea:', html.includes('BlogViewArea'));
    console.log('Has se_blog_text:', html.includes('se_blog_text'));
    console.log('Has article tag:', html.includes('<article'));
    console.log('Has iframe:', html.includes('<iframe'));
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFetch();
