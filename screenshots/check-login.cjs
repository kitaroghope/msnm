const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setViewportSize({ width: 1400, height: 900 });

  await page.goto('http://localhost/msnm/public/login', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(3000);

  // Get all inputs
  const inputs = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input')).map(el => ({
      type: el.type,
      id: el.id,
      name: el.name,
      placeholder: el.placeholder,
      autocomplete: el.autocomplete,
    }));
  });
  console.log('Inputs found:', JSON.stringify(inputs, null, 2));

  // Get the form
  const forms = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('form')).map(f => ({
      action: f.action,
      method: f.method,
      children: f.children.length,
    }));
  });
  console.log('Forms:', JSON.stringify(forms, null, 2));

  // Get app innerHTML
  const appHtml = await page.evaluate(() => {
    const app = document.querySelector('#app');
    return app ? app.innerHTML.substring(0, 800) : 'NOT FOUND';
  });
  console.log('App HTML:', appHtml);

  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
