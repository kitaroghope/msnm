const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setViewportSize({ width: 1400, height: 900 });

  const errors = [];
  const failedReqs = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('[console] ' + msg.text());
  });
  page.on('requestfailed', req => failedReqs.push({ url: req.url(), failure: req.failure() && req.failure().errorText }));

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(2000);

  console.log('Failed requests:', JSON.stringify(failedReqs, null, 2));
  console.log('Errors:', JSON.stringify(errors));

  const viteSrc = await page.evaluate(() => {
    const scripts = Array.from(document.querySelectorAll('script[src]'));
    return scripts.map(s => s.src);
  });
  console.log('Script sources:', viteSrc);

  const appHtml = await page.evaluate(() => {
    const app = document.querySelector('#app');
    return app ? app.innerHTML.substring(0, 300) : 'NOT FOUND';
  });
  console.log('App innerHTML:', appHtml);

  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
