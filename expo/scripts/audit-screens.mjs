// يفتح كل الشاشات في تصدير تطوير للويب ويجمع أخطاء وتحذيرات الكونسول: node scripts/audit-screens.mjs <مجلد التصدير>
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
}).listen(8085);
const routes = ['/', '/welcome', '/sign-in', '/sign-up', '/tasbih', '/adhan', '/qibla', '/quran', '/adhkar', '/settings', '/quran-reader?surah=1', '/statistics', '/privacy-policy', '/terms-of-use', '/nope'];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 31.95, longitude: 35.93 }, permissions: ['geolocation'] });
const found = new Map();
const add = (route, text) => {
  const key = text.slice(0, 260);
  if (!found.has(key)) found.set(key, new Set());
  found.get(key).add(route);
};
for (const route of routes) {
  const page = await context.newPage();
  page.on('pageerror', (e) => add(route, `pageerror ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') add(route, `${m.type()} ${m.text()} ${m.args().length > 1 ? m.location().url.slice(-40) : ''}`); });
  await page.goto(`http://localhost:8085${route}`);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: join(dir, `audit${route.replace(/\W/g, '_')}.png`) });
  await page.close();
}
for (const [text, where] of found) console.log([...where].join(','), '::', text);
console.log('unique', found.size);
await browser.close();
server.close();
