const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setViewportSize({ width: 1400, height: 900 });

  const moduleErrors = [];
  page.on('requestfailed', req => moduleErrors.push(req.url().split('/').pop() + ': ' + req.failure()?.errorText));
  page.on('pageerror', err => console.error('PAGE ERROR:', err.message));

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(4000);

  const html = await page.content();
  const hasPageTag = html.includes('page') && html.includes('component');
  console.log('Has inertia page tag:', hasPageTag);
  console.log('Module errors:', JSON.stringify(moduleErrors));

  const vueInfo = await page.evaluate(() => ({
    hasVue: typeof window.Vue !== 'undefined',
    appChildren: document.querySelector('#app') ? document.querySelector('#app').children.length : -1,
  }));
  console.log('Vue info:', JSON.stringify(vueInfo));

  await page.screenshot({ path: 'screenshots/debug-login6.png', fullPage: false });
  console.log('Done');
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
