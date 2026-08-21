const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      console.log(`[${msg.type()}] ${msg.text()}`);
    }
  });
  page.on('pageerror', err => console.log(`[PAGE ERR] ${err.message}`));

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle' });
  await page.waitForSelector('form');
  await page.locator('input[type="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 10000 });

  await page.waitForTimeout(2000);
  console.log('--- Dashboard URL:', page.url());
  console.log('--- App HTML (first 500):');
  const html = await page.evaluate(() => document.getElementById('app')?.innerHTML?.substring(0, 500));
  console.log(html);

  await browser.close();
})();
