// يلتقط شاشة التسبيح في تصدير الويب قبل العدّ وبعده: node scripts/verify-tasbih-scene.mjs <مجلد التصدير>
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
}).listen(8081);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:8081/tasbih');
await page.waitForTimeout(6000);
await page.screenshot({ path: join(dir, 'tasbih-0.png') });
const scene = await page.getByTestId('tasbih-scene').count();
if (scene) {
  for (let i = 0; i < 12; i++) { await page.mouse.click(195, 420); await page.waitForTimeout(90); }
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(dir, 'tasbih-12.png') });
}
const libraryTab = page.getByRole('tab', { name: /المكتبة|Library/ }).first();
if (await libraryTab.count()) {
  await libraryTab.click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(dir, 'tasbih-library.png') });
  await page.getByRole('tab', { name: /المسبحة|Counter/ }).first().click();
  await page.waitForTimeout(1200);
}
const addBtn = page.getByText(/Add Dhikr|إضافة ذكر/).first();
if (await addBtn.count()) {
  await addBtn.click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(dir, 'tasbih-menu.png') });
}
console.log(JSON.stringify({ url: page.url(), scene, errors }));
await browser.close();
server.close();
