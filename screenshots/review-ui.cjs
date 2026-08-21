const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const results = [];
  const baseUrl = 'http://localhost/msnm/public';

  // Capture console errors
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  async function capture(url, name, wait = 2000) {
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 10000 });
      await page.waitForTimeout(wait);
      const title = await page.title();
      const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 200));
      const h1 = await page.evaluate(() => {
        const el = document.querySelector('h1');
        return el ? el.innerText : '';
      });
      console.log(`[${name}] OK — title: "${title}" | h1: "${h1}"`);
      console.log(`  body: ${bodyText.replace(/\n/g, ' ').substring(0, 150)}`);
      if (consoleErrors.length > 0) {
        console.log(`  CONSOLE ERRORS: ${consoleErrors.join(' | ')}`);
        consoleErrors.length = 0;
      }
      results.push({ name, url, status: 'ok', title, h1 });
    } catch (e) {
      console.log(`[${name}] FAIL: ${e.message}`);
      results.push({ name, url, status: 'fail', error: e.message });
    }
  }

  // Public pages
  await capture(`${baseUrl}/login`, 'Login Page');
  await capture(`${baseUrl}/`, 'Root → Dashboard');

  // Authenticated pages — we need to log in first
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle', timeout: 10000 });
  await page.fill('input[name="email"]', 'admin@msnm.test');
  await page.fill('input[name="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 10000 });
  console.log('Login successful, now reviewing authenticated pages...\n');

  // Authenticated pages
  await capture(`${baseUrl}/dashboard`, 'Dashboard');
  await capture(`${baseUrl}/admissions`, 'Admissions Hub');
  await capture(`${baseUrl}/admissions/cycles`, 'Admission Cycles');
  await capture(`${baseUrl}/admissions/applicants`, 'Applicants List');
  await capture(`${baseUrl}/admissions/forms`, 'Application Forms');
  await capture(`${baseUrl}/staff`, 'Staff List');
  await capture(`${baseUrl}/settings`, 'Settings');
  await capture(`${baseUrl}/settings/roles`, 'Roles');
  await capture(`${baseUrl}/settings/permissions`, 'Permissions');
  await capture(`${baseUrl}/components`, 'Component Showcase');

  // Check for broken resources
  const brokenResources = [];
  page.on('response', response => {
    if (response.status() >= 400) {
      brokenResources.push({ url: response.url(), status: response.status() });
    }
  });

  await capture(`${baseUrl}/dashboard`, 'Final Dashboard Check');

  if (brokenResources.length > 0) {
    console.log('\nBroken resources:');
    brokenResources.forEach(r => console.log(`  [${r.status}] ${r.url}`));
  } else {
    console.log('\nNo broken resources detected.');
  }

  await browser.close();
  console.log('\nDone.');
})();
