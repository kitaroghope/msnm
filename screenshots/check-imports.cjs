const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setViewportSize({ width: 1400, height: 900 });

  const jsRequests = [];
  const failedReqs = [];
  page.on('response', async resp => {
    const url = resp.url();
    if (url.includes('.js')) {
      const status = resp.status();
      jsRequests.push({ url: url.split('/msnm/public/').pop() || url, status });
    }
  });
  page.on('requestfailed', req => failedReqs.push({ url: req.url().split('/msnm/public/').pop() || req.url(), failure: req.failure()?.errorText }));

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(4000);

  console.log('JS responses:', JSON.stringify(jsRequests, null, 2));
  console.log('Failed requests:', JSON.stringify(failedReqs, null, 2));

  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
