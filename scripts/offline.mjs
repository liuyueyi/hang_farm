import { chromium } from 'playwright';

const browser = await chromium.launch();

// ---------- 移动端布局 ----------
const mobile = await browser.newPage({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 2 });
await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await mobile.waitForTimeout(3000);
await mobile.screenshot({ path: 'mobile.png' });

// ---------- 离线结算 ----------
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// 造一点产能后再伪造 2 小时前的时间戳
await page.evaluate(() => {
  const r = window.__ranch;
  r.state.gold = { m: 5, e: 4 };
  r.state.stats.earned = { m: 5, e: 4 };
  r.actions.expandPlot(r.state);
  r.actions.buyAnimal(r.state, 'chicken');
  r.actions.hireWorker(r.state);
  for (let i = 0; i < 300; i++) r.sim.step(0.2);
});
await page.waitForTimeout(300);

await page.evaluate(() => {
  const key = 'starlit-ranch.save.v1';
  const raw = JSON.parse(localStorage.getItem(key));
  raw.lastSeen = Date.now() - 2 * 3600 * 1000;
  localStorage.setItem(key, JSON.stringify(raw));
});

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
await page.screenshot({ path: 'offline.png' });

const info = await page.evaluate(() => {
  const r = window.__ranch;
  return {
    modalOpen: !document.querySelector('.modal-backdrop')?.classList.contains('hidden'),
    title: document.querySelector('.modal-head h3')?.textContent,
    body: document.querySelector('.modal-body')?.textContent?.replace(/\s+/g, ' ').slice(0, 160),
    gold: `${r.state.gold.m.toFixed(2)}e${r.state.gold.e}`
  };
});
console.log(JSON.stringify(info, null, 2));

await browser.close();
