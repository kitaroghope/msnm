const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const errors = [];
  const logs = [];

  page.on('console', msg => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  page.on('pageerror', err => {
    errors.push(`PAGE ERROR: ${err.message}`);
  });

  page.on('requestfailed', req => {
    errors.push(`FAILED REQUEST: ${req.url()} — ${req.failure()?.errorText}`);
  });

  console.log('Loading login page...');
  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });

  // Check DOM state
  const appDiv = await page.$('#app');
  const appInner = await page.evaluate(() => document.getElementById('app')?.innerHTML?.substring(0, 300));
  const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 500));

  console.log('\n--- DOM CHECK ---');
  console.log('App div found:', !!appDiv);
  console.log('App inner HTML:', appInner);
  console.log('Body text:', bodyText);

  console.log('\n--- CONSOLE LOGS ---');
  logs.forEach(l => console.log(l));

  console.log('\n--- ERRORS ---');
  errors.forEach(e => console.log(e));

  // Try to interact with the page
  console.log('\n--- INTERACTION TEST ---');
  try {
    const emailInput = await page.waitForSelector('input[name="email"]', { timeout: 5000 });
    console.log('Email input found!');
    await emailInput.fill('admin@msnm.test');
    const passwordInput = await page.waitForSelector('input[name="password"]', { timeout: 5000 });
    console.log('Password input found!');
    await passwordInput.fill('password');
    await page.click('button[type="submit"]');
    console.log('Form submitted!');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    console.log('Redirected to dashboard!');
    const dashText = await page.evaluate(() => document.body.innerText.substring(0, 300));
    console.log('Dashboard body:', dashText);
  } catch (e) {
    console.log('Interaction failed:', e.message);
    // Screenshot on failure
    await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/ui-debug.png', fullPage: true });
    console.log('Screenshot saved to ui-debug.png');
  }

  await browser.close();
})();
