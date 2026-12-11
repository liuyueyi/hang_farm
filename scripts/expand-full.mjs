// 完整验证：五级地图 + 12 座工坊 + 全部动物（含猪/火鸡） + 扩张 + 转生保持
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

const report = await page.evaluate(async () => {
  const r = window.__ranch;
  const acts = r.actions;
  const st = r.state;
  const big = (n) => {
    const e = Math.floor(Math.log10(Math.max(1, n)));
    return { m: n / Math.pow(10, e), e };
  };
  const out = {};

  // 资源与解锁条件
  st.gold = big(1e20);
  st.stats.earned = big(1e21);
  st.prestige = 3;

  // 五级扩张（T0 → T4）
  out.expands = [];
  for (let i = 0; i < 4; i++) {
    const res = acts.expandMap(st);
    out.expands.push({ ok: res.ok, msg: res.msg, tier: st.mapTier });
  }

  // 所有地块
  const layout = (await import('/src/data/layout.ts')).getLayout(st.mapTier);
  out.plotSlots = layout.plots.length;
  let guard = 0;
  while (st.plots.length < layout.plots.length && guard++ < 100) {
    st.gold = big(1e20);
    acts.expandPlot(st);
  }

  // 所有动物 + 畜栏满级
  for (const id of ['chicken', 'sheep', 'cow', 'bee', 'duck', 'pig', 'turkey']) {
    for (let k = 0; k < 3; k++) acts.expandPen(st, id);
    const cap = acts.penCapacity(st, id);
    for (let k = 0; k < cap; k++) acts.buyAnimal(st, id);
  }

  // 所有工坊 + 升到 Lv.5
  const ids = Object.keys(layout.buildingSlots);
  for (const id of ids) {
    let res = acts.buildOrUpgrade(st, id);
    for (let k = 0; k < 4 && res.ok; k++) res = acts.buildOrUpgrade(st, id);
  }

  // 所有作物轮种
  for (let i = 0; i < st.plots.length; i++) {
    const crops = ['wheat', 'corn', 'pumpkin', 'starwheat', 'moonberry', 'oat', 'cane'];
    acts.plantPlot(st, i, crops[i % crops.length]);
  }

  out.tier = st.mapTier;
  out.plots = st.plots.length;
  out.animals = st.animals.length;
  out.buildings = st.buildings.map((b) => `${b.id}:${b.level}`);
  out.gold = st.gold;
  return out;
});

// 重新加载使场景按最终等级重建
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(4000);
await page.screenshot({ path: 'docs/screenshots/expanded-full.png' });

const after = await page.evaluate(() => {
  const st = window.__ranch.state;
  return {
    tier: st.mapTier,
    plots: st.plots.length,
    animals: st.animals.length,
    buildings: st.buildings.length,
    gold: Math.round(st.gold.m * Math.pow(10, st.gold.e)),
    cps: Math.round(window.__ranch.sim.cps)
  };
});

console.log(JSON.stringify({ report, after, errors }, null, 2));
await browser.close();
