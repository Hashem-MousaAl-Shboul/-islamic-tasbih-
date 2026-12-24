// يلتقط كل الشاشات في تصدير الويب بالفاتح والداكن: node scripts/verify-palette.mjs <مجلد التصدير>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from '/usr/local/lib/node_modules/playwright/index.mjs';

const dir = process.argv[2];
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = createServer(async (req, res) => {
  let file = join(dir, decodeURIComponent(req.url.split('?')[0]));
  let body = await readFile(file).catch(() => null);
  if (!body) { file = join(dir, 'index.html'); body = await readFile(file); }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(body);
}).listen(8084);
const browser = await chromium.launch();
const errors = [];
for (const mode of ['Light', 'Dark']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:8084/settings');
  await page.waitForTimeout(5000);
  await page.getByText(mode, { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(dir, `${mode}-settings.png`) });
  for (const tab of ['Tasbih', 'Adhan', 'Qibla', 'Quran', 'Adhkar']) {
    await page.getByRole('button', { name: tab, exact: false }).last().click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(dir, `${mode}-${tab}.png`) });
  }
  await page.close();
}
console.log(JSON.stringify({ errors }));
await browser.close();
server.close();
