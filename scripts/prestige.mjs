import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('tmp/screenshots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2200);

// 构造可转生状态
await page.evaluate(() => {
  const r = window.__ranch;
  r.state.gold = { m: 1, e: 6 };
  r.state.stats.earned = { m: 1, e: 6 };
  r.state.plots.push({ id: 2, crop: 'wheat', stage: 3, progress: 1 });
  r.actions.buyAnimal(r.state, 'chicken');
});
await page.waitForTimeout(400);

await page.getByRole('button', { name: /庆典/ }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: 'tmp/screenshots/ui-prestige-ready.png' });

const btn = page.locator('.modal-foot button, .modal-body button').filter({ hasText: /举办庆典|确认重置/ });
await btn.first().click();
await page.waitForTimeout(250);
const armed = await page.evaluate(() => document.querySelector('.modal-body .btn')?.textContent);
await btn.first().click();
await page.waitForTimeout(900);

const after = await page.evaluate(() => {
  const s = window.__ranch.state;
  return {
    gold: `${s.gold.m.toFixed(2)}e${s.gold.e}`,
    stars: s.stars,
    prestige: s.prestige,
    plots: s.plots.length,
    animals: s.animals.length,
    buildings: s.buildings.length,
    workers: s.workers.length,
    orders: s.orders.length
  };
});
console.log('ARMED_TEXT', armed);
console.log('AFTER_PRESTIGE', JSON.stringify(after));
await page.screenshot({ path: 'tmp/screenshots/after-prestige.png' });

// 存档往返
const roundTrip = await page.evaluate(() => {
  const r = window.__ranch;
  const mod = r.actions;
  const before = JSON.stringify(r.state).length;
  return { before, mod: !!mod };
});
console.log('SAVE', JSON.stringify(roundTrip));

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
