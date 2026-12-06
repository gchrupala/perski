// Renders icons/icon.html to the PNG icons of the app (needs Playwright):
// node tools/make_icons.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const [name, size] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
    const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
    await p.goto('file://' + path.join(__dirname, '../icons/icon.html'));
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await (await p.$('.icon')).screenshot({ path: path.join(__dirname, '../icons/' + name) });
  }
  await b.close();
})();
