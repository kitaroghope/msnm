const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => console.log(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => console.log(`[PAGE ERR] ${err.message}`));
  page.on('response', async res => {
    if (res.url().includes('/login') && res.request().method() === 'POST') {
      console.log('POST /login:', res.status(), res.url());
    }
  });

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForSelector('form', { timeout: 10000 });

  await page.locator('input[type="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');
  await page.locator('button[type="submit"]').click();

  await page.waitForTimeout(5000);
  console.log('Final URL:', page.url());
  await browser.close();
})();
