const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const logs = [];
  page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => logs.push(`[PAGE ERR] ${err.message}`));

  // Intercept network requests
  page.on('response', async res => {
    if (res.url().includes('/login') && res.request().method() === 'POST') {
      console.log('POST /login response status:', res.status());
      console.log('Headers:', JSON.stringify(await res.allHeaders(), null, 2));
      try {
        const body = await res.text();
        console.log('Response body:', body.substring(0, 500));
      } catch(e) {}
    }
  });

  console.log('Loading login...');
  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForSelector('form', { timeout: 10000 });

  // Fill
  await page.locator('input[type="email"], input[name="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');

  // Click and watch
  console.log('Clicking Sign In...');
  await page.locator('button[type="submit"]').click();

  // Wait for any response
  await page.waitForTimeout(5000);
  console.log('Current URL after submit:', page.url());
  console.log('Body:', (await page.evaluate(() => document.body.innerText)).substring(0, 200));

  // Check cookies
  const cookies = await context.cookies();
  console.log('Cookies:', JSON.stringify(cookies.map(c => ({ name: c.name, value: c.value.substring(0, 20) }))));

  console.log('\nAll logs:');
  logs.forEach(l => console.log(l));

  await browser.close();
})();
