const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Get the cookies
  const cookies = await context.cookies();

  // Login
  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('admin@msnm.test');
  await page.locator('input[type="password"]').fill('password');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 10000 });

  // Get the page data
  const pageData = await page.evaluate(() => {
    const script = document.querySelector('script[data-page]');
    if (!script) return null;
    const data = JSON.parse(script.textContent);
    return {
      url: data.url,
      component: data.component,
      auth: data.props?.auth,
      ziggy: window.Ziggy,
    };
  });

  console.log('Page URL:', pageData?.url);
  console.log('Component:', pageData?.component);
  console.log('Auth user:', JSON.stringify(pageData?.auth?.user, null, 2));
  console.log('Ziggy:', JSON.stringify(pageData?.ziggy, null, 2).substring(0, 500));

  await browser.close();
})();
