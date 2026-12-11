import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('docs/screenshots', { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(5200);
await page.screenshot({ path: 'docs/screenshots/hero.png' });

// 发展中：12 块地 + 全部工坊 + 牲畜
await page.evaluate(() => {
  const r = window.__ranch;
  const { state, sim, actions } = r;
  state.gold = { m: 2, e: 8 };
  state.stats.earned = { m: 2, e: 8 };
  for (let i = 0; i < 10; i++) actions.expandPlot(state);
  for (const id of ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'starworks']) {
    actions.buildOrUpgrade(state, id);
    actions.buildOrUpgrade(state, id);
  }
  for (let i = 0; i < 4; i++) actions.buyAnimal(state, 'chicken');
  for (let i = 0; i < 4; i++) actions.buyAnimal(state, 'sheep');
  for (let i = 0; i < 3; i++) actions.buyAnimal(state, 'cow');
  for (let i = 0; i < 3; i++) actions.buyAnimal(state, 'bee');
  for (let i = 0; i < 6; i++) actions.hireWorker(state);
  actions.setCrop(state, 'corn');
  for (let i = 0; i < 400; i++) sim.step(0.2);
  state.playTime = 90;
  state.weather.id = 'sunny';
  state.weather.remaining = 50;
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'docs/screenshots/late.png' });

// 星夜
await page.evaluate(() => {
  const r = window.__ranch;
  r.state.playTime = 250;
  r.state.weather.id = 'starlight';
  r.state.weather.remaining = 40;
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'docs/screenshots/night.png' });

// 工坊面板
await page.evaluate(() => {
  const r = window.__ranch;
  r.state.playTime = 60;
  r.state.weather.id = 'sunny';
});
await page.getByRole('button', { name: '🏗️ 工坊' }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: 'docs/screenshots/ui-workshops.png' });
await page.keyboard.press('Escape');

// 移动端
const mobile = await browser.newPage({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 2 });
await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await mobile.waitForTimeout(4200);
await mobile.screenshot({ path: 'docs/screenshots/mobile.png' });

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
