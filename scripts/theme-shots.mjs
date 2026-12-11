// 生成 Tier 3 森林 / Tier 4 麦田主题区域截图
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('docs/screenshots', { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);

for (const tier of [3, 4]) {
  await page.evaluate(async (t) => {
    const r = window.__ranch;
    const s = r.state;
    const layout = (await import('/src/data/layout.ts')).getLayout(t);
    const buildings = (await import('/src/data/buildings.ts')).BUILDINGS;
    s.mapTier = t;
    s.gold = { m: 9, e: 12 };
    s.stats.earned = { m: 9, e: 12 };
    while (s.plots.length < layout.plots.length) {
      s.plots.push({ id: s.plots.length, crop: ['wheat', 'corn', 'pumpkin'][s.plots.length % 3], stage: 3, progress: 1 });
    }
    for (const id of layout.buildingIds) {
      if (!s.buildings.some((b) => b.id === id)) {
        const def = buildings[id];
        const buffers = {};
        for (const inp of def.inputs) buffers[inp.id] = 0;
        s.buildings.push({ id, level: 1, buffers, progress: 0, lastOutputAt: 0 });
      }
    }
    for (const type of Object.keys(layout.pens)) {
      const z = layout.pens[type];
      const owned = s.animals.filter((a) => a.type === type).length;
      for (let i = owned; i < 3; i++) {
        s.animals.push({
          id: s.animals.length, type,
          gx: z.gx + 0.5 + Math.random() * (z.w - 1),
          gy: z.gy + 0.5 + Math.random() * (z.h - 1),
          timer: Math.random() * 5, dirX: 0, dirY: 0, moveTimer: Math.random() * 2
        });
      }
    }
    localStorage.setItem('starlit-ranch.save.v1', JSON.stringify(s));
  }, tier);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const path = tier === 3 ? 'docs/screenshots/forest-tier.png' : 'docs/screenshots/wheat-tier.png';
  await page.screenshot({ path });
  console.log('saved', path);
}
console.log(JSON.stringify({ errors }));
await browser.close();
