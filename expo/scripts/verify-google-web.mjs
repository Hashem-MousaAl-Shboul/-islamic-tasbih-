// يخدم تصدير الويب ويضغط زر Google ويطبع عنوان النافذة المنبثقة
// الاستخدام: node scripts/verify-google-web.mjs <مجلد التصدير>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from '/usr/local/lib/node_modules/playwright/index.mjs';

const dir = process.argv[2];
const types = { '.js': 'application/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  for (const file of [join(dir, path), join(dir, `${path}.html`), join(dir, 'index.html')]) {
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
      return res.end(body);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(8081);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /Auth|rror/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 300)));
await page.goto('http://localhost:8081/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${dir}/signin.png` });
const popupPromise = page.waitForEvent('popup', { timeout: 15000 });
await page.getByRole('button', { name: /Google/ }).first().click({ force: true }); // الزر ينبض باستمرار
const popup = await popupPromise.catch(async (e) => { await page.screenshot({ path: `${dir}/fail.png` }); console.log('URL', page.url()); throw e; });
await popup.waitForURL(/accounts\.google\.com/, { timeout: 20000 });
await popup.waitForLoadState('domcontentloaded');
await popup.screenshot({ path: `${dir}/popup.png` });
console.log(JSON.stringify({ popup: popup.url().slice(0, 500), title: await popup.title(), errors }, null, 2));
await browser.close();
server.close();
