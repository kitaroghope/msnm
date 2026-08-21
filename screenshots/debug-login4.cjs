const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', msg => console.log(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => console.log(`[PAGE ERR] ${err.message}`));
  page.on('response', async res => {
    if (res.url().includes('/login')) {
      console.log(`RESPONSE ${res.request().method()} ${res.url()} → ${res.status()}`);
      if (res.status() === 302) {
        console.log('  Location:', res.headers().location);
      }
    }
  });

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle' });
  await page.waitForSelector('form');

  // Check Ziggy is available
  const ziggy = await page.evaluate(() => window.Ziggy);
  console.log('Ziggy available:', !!ziggy);
  console.log('Ziggy location:', ziggy?.location);

  await page.locator('input[type="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');
  await page.locator('button[type="submit"]').click();

  await page.waitForTimeout(5000);
  console.log('Final URL:', page.url());
  const cookies = await context.cookies();
  console.log('Cookies:', cookies.map(c => c.name).join(', '));
  await browser.close();
})();
