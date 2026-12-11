import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const log = await page.evaluate(() => {
  const r = window.__ranch;
  const { state, sim, actions } = r;
  const out = [];
  const ff = (sec) => {
    const step = 0.2;
    for (let t = 0; t < sec; t += step) sim.step(step);
  };

  // 直接注入金币，构造后期场景
  state.gold = { m: 1, e: 9 };
  state.stats.earned = { m: 1, e: 9 };

  for (let i = 0; i < 10; i++) actions.expandPlot(state);
  for (const id of ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'starworks']) {
    const res = actions.buildOrUpgrade(state, id);
    out.push(`${id}: ${res.ok} ${res.msg ?? ''}`);
  }
  for (let i = 0; i < 5; i++) actions.buyAnimal(state, 'chicken');
  for (let i = 0; i < 4; i++) actions.buyAnimal(state, 'sheep');
  for (let i = 0; i < 3; i++) actions.buyAnimal(state, 'cow');
  for (let i = 0; i < 3; i++) actions.buyAnimal(state, 'bee');
  for (let i = 0; i < 5; i++) actions.hireWorker(state);
  actions.setCrop(state, 'corn');

  ff(90);
  out.push(`gold=${state.gold.m.toFixed(2)}e${state.gold.e} cps=${sim.cps.toFixed(1)}`);
  out.push(`plots=${state.plots.length} animals=${state.animals.length} workers=${state.workers.length}`);
  out.push(`inv=${JSON.stringify(state.inventory)}`);
  out.push(`goods=${JSON.stringify(state.goods)}`);
  return out;
});

console.log(log.join('\n'));
await page.waitForTimeout(800);
await page.screenshot({ path: 'farm-late.png' });

// 夜晚 + 星夜
await page.evaluate(() => {
  const r = window.__ranch;
  r.state.playTime = 250;
  r.state.weather.id = 'starlight';
  r.state.weather.remaining = 45;
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'farm-night.png' });

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
