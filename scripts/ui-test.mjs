import { chromium } from 'playwright';

const url = 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
});

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const snap = () =>
  page.evaluate(() => {
    const r = window.__ranch;
    const s = r.state;
    return {
      gold: `${s.gold.m.toFixed(2)}e${s.gold.e}`,
      cps: Number(r.sim.cps.toFixed(2)),
      plots: s.plots.map((p) => `${p.crop ?? '-'}:${p.stage}:${p.progress.toFixed(2)}`),
      inv: s.inventory,
      goods: s.goods,
      orders: s.orders.map((o) => `${o.tplId}:${o.need.qty}`),
      buildings: s.buildings.map((b) => `${b.id} L${b.level}`),
      animals: s.animals.length,
      workers: s.workers.length
    };
  });

console.log('BEFORE', JSON.stringify(await snap()));

// 点击 0 号农田（成熟时收获）
const clickPlot = async (idx) => {
  const pos = await page.evaluate((i) => {
    const r = window.__ranch;
    const cam = r.game.scene.getScene('Ranch').cameras.main;
    const slots = [
      [2, 3],
      [3, 3],
      [4, 3],
      [2, 4],
      [3, 4],
      [4, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [2, 6],
      [3, 6],
      [4, 6]
    ];
    const [gx, gy] = slots[i];
    const wx = (gx - gy) * 32 + 448;
    const wy = (gx + gy) * 16 + 16;
    return {
      x: (wx - cam.worldView.x) * cam.zoom,
      y: (wy - cam.worldView.y) * cam.zoom
    };
  }, idx);
  await page.mouse.click(pos.x, pos.y);
};

await page.waitForTimeout(6000);
await clickPlot(0);
await page.waitForTimeout(6000);
console.log('AFTER', JSON.stringify(await snap()));

const openModal = async (label, file) => {
  await page.getByRole('button', { name: label }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: file });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
};

await openModal('🏗️ 工坊', 'ui-buildings.png');
await openModal('🐄 动物', 'ui-animals.png');
await openModal('🪙 市场', 'ui-market.png');
await openModal('🎪 庆典', 'ui-prestige.png');
await openModal('💾', 'ui-save.png');
await openModal('❓', 'ui-help.png');

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
