// 验证离线结算：在页面加载前预置一份 2 小时前的存档
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('tmp/screenshots', { recursive: true });
const URL = 'http://127.0.0.1:5173/';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

// 先正常进一次，拿到初始存档结构
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const base = await page.evaluate(() => localStorage.getItem('starlit-ranch.save.v1'));
const parsed = JSON.parse(base);
// 伪造：2 小时前离开，给足资源让离线有产出
parsed.lastSeen = Date.now() - 2 * 3600 * 1000;
parsed.gold = 50000;
parsed.plots = parsed.plots.map((p) => (p ? { ...p, stage: 3 } : p));
parsed.animals = parsed.animals.map((a) => ({ ...a, timer: 0 }));

await ctx.addInitScript((raw) => {
  localStorage.setItem('starlit-ranch.save.v1', raw);
}, JSON.stringify(parsed));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

const info = await page.evaluate(() => {
  const modal = document.querySelector('.modal-backdrop');
  const st = window.__ranch?.state;
  return {
    modalOpen: !!modal,
    modalTitle: document.querySelector('.modal-title')?.textContent ?? null,
    modalText: document.querySelector('.modal-body')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 160) ?? null,
    gold: st ? Math.round(st.gold) : null,
    lastOffline: st?.lastOffline ?? null
  };
});

await page.screenshot({ path: 'tmp/screenshots/offline-check.png' });
console.log(JSON.stringify({ ...info, errors }, null, 2));
await browser.close();
