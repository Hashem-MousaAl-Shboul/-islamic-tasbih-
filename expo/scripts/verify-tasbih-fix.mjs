// لقطات تحقق لشاشة التسبيح: (1) بلا عدّ للتحقق من اختفاء بانر DOM، (2) بعد تجاوز الهدف للشخصية الاحتفالية
import { chromium } from '/usr/local/lib/node_modules/playwright/index.mjs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8081';
const seed = {
  '@sabbah_guest_user': JSON.stringify({ id: 'guest', name: 'Guest', isGuest: true }),
  'welcome_screen_seen': 'true',
  '@tasbih_settings': JSON.stringify({ dailyGoal: 300, soundEnabled: false, vibrationEnabled: true, autoReset: false }),
};

const run = async () => {
  const browser = await chromium.launch();

  // الحالة 1: صفرة معدومة — يجب ألا يوجد بانر "Invalid DOM property"
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const p1 = await ctx1.newPage();
  const errors1 = [];
  const banners1 = [];
  p1.on('pageerror', (e) => errors1.push(String(e)));
  await p1.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, seed);
  await p1.goto(`${BASE}/tasbih`, { waitUntil: 'networkidle' });
  await p1.waitForTimeout(4000);
  for (const el of await p1.locator('text=Invalid DOM property').all()) banners1.push(await el.textContent());
  await p1.screenshot({ path: '/tmp/tasbih-fixed-0.png' });
  await ctx1.close();

  // الحالة 2: اليوم 45 والعد 33/33 — الشخصية الاحتفالية
  const stats = { totalCount: 345, todayCount: 45, streakDays: 3, completedSessions: 2, favoriteItem: '1' };
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const p2 = await ctx2.newPage();
  const errors2 = [];
  p2.on('pageerror', (e) => errors2.push(String(e)));
  await p2.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, { ...seed, '@tasbih_stats': JSON.stringify(stats) });
  await p2.goto(`${BASE}/tasbih`, { waitUntil: 'networkidle' });
  await p2.waitForTimeout(3000);
  // زد العد 33 مرة بالنقر على المشهد
  const scene = p2.locator('[data-testid="tasbih-scene"]').first();
  const tapTarget = (await scene.count()) > 0 ? scene : p2.locator('body');
  for (let i = 0; i < 33; i++) {
    await tapTarget.click({ position: { x: 60, y: 300 } }).catch(() => {});
  }
  // الإكمال ينقل للصيغة التالية بعد 500ms: صوّر فورًا بعد النقرة الحاسمة
  await p2.waitForTimeout(150);
  const celebr = await p2.locator('text=تَقَبَّلَ اللهُ مِنَّا وَمِنْكُم').count();
  await p2.screenshot({ path: '/tmp/tasbih-fixed-done.png' });
  await ctx2.close();
  await browser.close();

  console.log(JSON.stringify({
    banners1: banners1.length,
    errors1,
    errors2,
    celebratoryMessageFound: celebr > 0,
  }, null, 2));
};

run().catch((e) => { console.error(e); process.exit(1); });
