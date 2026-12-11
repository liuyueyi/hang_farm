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
await page.waitForTimeout(2500);

// 快进 + 自动经营，得到一个"发展中"的牧场用于截图与数值验证
const report = await page.evaluate(() => {
  const r = window.__ranch;
  const { sim, state, actions } = r;
  const log = [];

  const ff = (sec) => {
    const step = 0.2;
    for (let t = 0; t < sec; t += step) sim.step(step);
  };

  ff(60);
  log.push(`t=60s gold=${state.gold.m.toFixed(2)}e${state.gold.e} cps=${sim.cps.toFixed(1)} plots=${state.plots.length}`);

  // 扩建农田到 6 块
  for (let i = 0; i < 4; i++) {
    const res = actions.expandPlot(state);
    log.push(`expand: ${res.ok} ${res.msg ?? ''}`);
    ff(20);
  }
  // 动物与工人
  for (let i = 0; i < 3; i++) {
    const res = actions.buyAnimal(state, 'chicken');
    log.push(`chicken: ${res.ok} ${res.msg ?? ''}`);
    ff(15);
  }
  for (let i = 0; i < 2; i++) {
    const res = actions.hireWorker(state);
    log.push(`worker: ${res.ok} ${res.msg ?? ''}`);
    ff(20);
  }
  const b = actions.buildOrUpgrade(state, 'bakery');
  log.push(`bakery: ${b.ok} ${b.msg ?? ''}`);
  ff(120);

  // 收一次订单
  const ready = state.orders.find((o) => {
    const have = o.need.id in state.inventory ? state.inventory[o.need.id] : state.goods[o.need.id];
    return have >= o.need.qty;
  });
  if (ready) {
    const res = actions.claimOrder(state, ready.uid);
    log.push(`order: ${res.ok} ${res.msg ?? ''}`);
  } else {
    log.push('order: none ready');
  }

  ff(180);
  log.push(
    `final gold=${state.gold.m.toFixed(2)}e${state.gold.e} cps=${sim.cps.toFixed(1)} ` +
      `plots=${state.plots.length} animals=${state.animals.length} workers=${state.workers.length} ` +
      `buildings=${state.buildings.map((x) => x.id + ':' + x.level).join(',')}`
  );
  log.push(`inv=${JSON.stringify(state.inventory)}`);
  log.push(`goods=${JSON.stringify(state.goods)}`);
  log.push(`stats=${JSON.stringify(state.stats)}`);
  return log;
});

console.log(report.join('\n'));
await page.waitForTimeout(1200);
await page.screenshot({ path: 'tmp/screenshots/farm-mid.png' });

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
