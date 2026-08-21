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

  // --- Login ---
  console.log('1. Loading login page...');
  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });

  // Wait for Vue to hydrate (form to appear)
  await page.waitForSelector('form', { timeout: 10000 });

  // Fill credentials
  await page.locator('input[type="email"], input[name="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');

  // Click sign in
  await page.locator('button[type="submit"]').click();

  try {
    await page.waitForURL('**/dashboard', { timeout: 15000 });
    console.log('✓ Login successful, at dashboard');
  } catch (e) {
    console.log('⚠ Did not redirect to dashboard. Current URL:', page.url());
    const body = await page.evaluate(() => document.body.innerText.substring(0, 200));
    console.log('Page content:', body);
    await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/after-login.png' });
  }

  // --- Review authenticated pages ---
  const pages = [
    ['http://localhost/msnm/public/dashboard', 'Dashboard'],
    ['http://localhost/msnm/public/admissions', 'Admissions Hub'],
    ['http://localhost/msnm/public/admissions/cycles', 'Admission Cycles'],
    ['http://localhost/msnm/public/admissions/applicants', 'Applicants'],
    ['http://localhost/msnm/public/admissions/forms', 'Application Forms'],
    ['http://localhost/msnm/public/staff', 'Staff'],
    ['http://localhost/msnm/public/settings', 'Settings Hub'],
    ['http://localhost/msnm/public/settings/roles', 'Roles'],
    ['http://localhost/msnm/public/settings/permissions', 'Permissions'],
    ['http://localhost/msnm/public/components', 'Component Showcase'],
  ];

  for (const [url, name] of pages) {
    const before = allErrors.length;
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(1500);
      const bodyText = await page.evaluate(() =>
        document.body.innerText.substring(0, 400).replace(/\s+/g, ' ').trim()
      );
      const newErrors = allErrors.slice(before);
      const hasError = newErrors.some(e => e.includes('[page error]') || e.includes('[console error]'));
      const marker = hasError ? '⚠' : '✓';
      console.log(`${marker} ${name}`);
      console.log(`  ${bodyText.substring(0, 150)}`);
      if (hasError) newErrors.forEach(e => console.log(`  ERROR: ${e}`));
    } catch (e) {
      console.log(`✗ ${name}: FAIL — ${e.message}`);
    }
  }

  await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/final-dashboard.png' });
  console.log('\nFinal screenshot: screenshots/final-dashboard.png');
  await browser.close();
  console.log('\nDone. Critical JS errors:', allErrors.filter(e => e.includes('[page error]')).length);
})();
