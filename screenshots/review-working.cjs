const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const allErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') allErrors.push(`[console error] ${msg.text()}`);
  });
  page.on('pageerror', err => allErrors.push(`[page error] ${err.message}`));

  const BASE = 'http://localhost/msnm/public';

  // --- Login ---
  console.log('1. Loading login page...');
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForSelector('form', { timeout: 10000 });

  await page.locator('input[type="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');
  await page.locator('button[type="submit"]').click();

  try {
    await page.waitForURL('**/dashboard', { timeout: 15000 });
    console.log('✓ Login successful → dashboard');
  } catch (e) {
    console.log('⚠ Login redirect did not reach dashboard. URL:', page.url());
  }

  // --- Review authenticated pages ---
  const pages = [
    ['/dashboard', 'Dashboard'],
    ['/admissions', 'Admissions Hub'],
    ['/admissions/cycles', 'Admission Cycles'],
    ['/admissions/applicants', 'Applicants'],
    ['/admissions/forms', 'Application Forms'],
    ['/staff', 'Staff'],
    ['/staff/create', 'Staff Create'],
    ['/settings', 'Settings Hub'],
    ['/settings/roles', 'Roles'],
    ['/settings/permissions', 'Permissions'],
    ['/components', 'Component Showcase'],
  ];

  console.log('\n--- Page Review ---');
  for (const [path, name] of pages) {
    const before = allErrors.length;
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(1500);
      const bodyText = (await page.evaluate(() => document.body.innerText))
        .replace(/\s+/g, ' ').trim().substring(0, 200);
      const newErrors = allErrors.slice(before);
      const hasError = newErrors.some(e => e.includes('[page error]') || e.includes('[console error]'));
      const marker = hasError ? '⚠' : '✓';
      console.log(`${marker} ${name}`);
      console.log(`  ${bodyText.substring(0, 120)}`);
    } catch (e) {
      console.log(`✗ ${name}: FAIL — ${e.message}`);
    }
  }

  const pageErrors = allErrors.filter(e => e.includes('[page error]'));
  const consoleErrors = allErrors.filter(e => e.includes('[console error]'));
  console.log(`\nPage errors: ${pageErrors.length}, Console errors: ${consoleErrors.length}`);

  await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/final-review.png', fullPage: true });
  console.log('Screenshot: screenshots/final-review.png');
  await browser.close();
})();
