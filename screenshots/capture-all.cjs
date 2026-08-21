const { chromium } = require('playwright');

async function capture(ctx, url, filename) {
  const page = await ctx.newPage();
  page.setViewportSize({ width: 1400, height: 900 });

  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('[E] ' + msg.text().substring(0, 80));
  });

  await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
  // Wait for Vue Inertia to finish hydrating — check for a known element
  try {
    await page.waitForSelector('input[type=email], input[type=text], .card', { timeout: 8000 });
  } catch(e) {
    // fall through — still take screenshot
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshots/' + filename + '.png', fullPage: false });

  const hasInputs = await page.evaluate(() => document.querySelectorAll('input').length);
  console.log(`${filename}: errors=${errors.length} inputs=${hasInputs}`);
  if (errors.length > 0) errors.forEach(e => console.log('  ', e));
  await page.close();
}

(async () => {
  const fs = require('fs');
  if (!fs.existsSync('screenshots')) fs.mkdirSync('screenshots');

  const browser = await chromium.launch({ headless: true });

  // ── 1. Login page (no auth needed) ────────────────────────────────────
  await capture(browser, 'http://localhost/msnm/public/login', '01-login');

  // ── 2. Authenticate ────────────────────────────────────────────────────
  const authCtx = await browser.newContext();
  const loginPage = await authCtx.newPage();
  loginPage.setViewportSize({ width: 1400, height: 900 });

  await loginPage.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await loginPage.waitForTimeout(3000);

  // Fill form by checking all input fields
  const emailInput = await loginPage.waitForSelector('input', { timeout: 10000 });
  await emailInput.fill('admin@msnm.test');
  await loginPage.locator('input[type=password]').fill('password');
  await loginPage.locator('button[type=submit]').click();

  try {
    await loginPage.waitForURL('**dashboard**', { timeout: 12000 });
  } catch(e) {
    console.log('Login redirect timed out, trying dashboard directly');
  }
  await loginPage.waitForTimeout(3000);
  await loginPage.screenshot({ path: 'screenshots/02-dashboard.png', fullPage: false });
  console.log('02-dashboard: captured');
  await loginPage.close();

  // ── 3. Authenticated pages ─────────────────────────────────────────────
  const pages = [
    ['http://localhost/msnm/public/staff',                  '03-staff'],
    ['http://localhost/msnm/public/admissions/applicants',    '04-applicants'],
    ['http://localhost/msnm/public/admissions/cycles',       '05-cycles'],
    ['http://localhost/msnm/public/settings/roles',          '06-roles'],
    ['http://localhost/msnm/public/forms',                  '07-forms'],
    ['http://localhost/msnm/public/components',             '08-showcase'],
    ['http://localhost/msnm/public/enrollments',           '09-enrollments'],
    ['http://localhost/msnm/public/finance',               '10-finance'],
    ['http://localhost/msnm/public/settings',              '11-settings'],
    ['http://localhost/msnm/public/courses',               '12-courses'],
  ];

  for (const [url, name] of pages) {
    await capture(authCtx, url, name);
  }

  await browser.close();
  console.log('\nAll screenshots captured!');
})().catch(e => { console.error('FATAL:', e.message, e.stack); process.exit(1); });
