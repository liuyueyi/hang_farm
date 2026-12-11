// 验证地图扩张：连续扩张到 tier2，截图检查地形与建筑槽位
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

// 注入资源 + 解锁条件，直接调用扩张
const report = await page.evaluate(async () => {
  const r = window.__ranch;
  const acts = r.actions;
  const state = r.state;
  const big = (n) => ({ m: n / Math.pow(10, Math.floor(Math.log10(Math.max(1, n)))), e: Math.floor(Math.log10(Math.max(1, n))) });
  state.gold = big(1e9);
  state.stats.earned = big(1e10);
  const out = [];
  for (let i = 0; i < 2; i++) {
    const res = acts.expandMap(state);
    out.push({ res, tier: state.mapTier });
    if (res.ok) window.dispatchEvent(new CustomEvent('noop'));
  }
  return { out, tier: state.mapTier };
});

// 用真实 UI 触发世界重建
await page.evaluate(() => {
  window.__ranch.state.mapTier = 2;
});
await page.waitForTimeout(500);

// 通过 bus 触发重建（DEV 暴露里没有 bus，用重新加载让场景按新 tier 建立）
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(4000);

const info = await page.evaluate(() => {
  const st = window.__ranch.state;
  return {
    tier: st.mapTier,
    gold: st.gold,
    plots: st.plots.length,
    buildings: st.buildings.map((b) => b.id)
  };
});

await page.screenshot({ path: 'docs/screenshots/expanded-tier2.png' });

// 打开领地面板
const landBtn = page.locator('.actionbar button').first();
await landBtn.click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'docs/screenshots/territory.png' });

console.log(JSON.stringify({ report, info, errors }, null, 2));
await browser.close();
