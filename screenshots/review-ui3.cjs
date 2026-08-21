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
  page.on('requestfailed', req => {
    allErrors.push(`[404+] ${req.url()}`);
  });

  // --- Login and get session ---
  console.log('1. Loading login page...');
  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });

  // Fill credentials directly via JS (bypasses visibility check issues)
  await page.evaluate(() => {
    const inputs = document.querySelectorAll('input');
    inputs.forEach(input => {
      if (input.type === 'email' || input.name === 'email') input.value = 'admin@msnm.test';
      if (input.type === 'password' || input.name === 'password') input.value = 'password';
    });
  });

  // Trigger form submit
  await page.evaluate(() => {
    const form = document.querySelector('form');
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  try {
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    console.log('✓ Login successful, at dashboard');
  } catch (e) {
    console.log('⚠ Login redirect did not reach dashboard, current URL:', page.url());
    await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/after-login.png' });
  }

  // --- Review authenticated pages ---
  const pages = [
    ['/msnm/public/dashboard', 'Dashboard'],
    ['/msnm/public/admissions', 'Admissions Hub'],
    ['/msnm/public/admissions/cycles', 'Admission Cycles'],
    ['/msnm/public/admissions/applicants', 'Applicants'],
    ['/msnm/public/admissions/forms', 'Application Forms'],
    ['/msnm/public/staff', 'Staff'],
    ['/msnm/public/settings', 'Settings Hub'],
    ['/msnm/public/settings/roles', 'Roles'],
    ['/msnm/public/settings/permissions', 'Permissions'],
    ['/msnm/public/components', 'Component Showcase'],
  ];

  for (const [url, name] of pages) {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1000);
    const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 300).replace(/\s+/g, ' ').trim());
    const status = allErrors.filter(e => e.includes('404') || e.includes('error')).length === 0 ? '✓' : '⚠';
    console.log(`${status} ${name}: ${bodyText.substring(0, 120)}`);
  }

  // --- Report errors ---
  const criticalErrors = allErrors.filter(e => e.includes('[page error]') || e.includes('[console error]'));
  if (criticalErrors.length > 0) {
    console.log('\nCritical JS errors:');
    criticalErrors.forEach(e => console.log('  ', e));
  } else {
    console.log('\n✓ No critical JS errors found');
  }

  await page.screenshot({ path: 'C:/xampp/htdocs/msnm/screenshots/final-dashboard.png' });
  console.log('\nFinal screenshot: screenshots/final-dashboard.png');
  await browser.close();
  console.log('Done.');
})();
