import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const out = process.argv[3] || 'shot.png';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
await page.screenshot({ path: out });

const info = await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  return {
    canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
    boot: document.getElementById('boot-screen')?.className,
    hud: document.querySelectorAll('.stat').length,
    orders: document.querySelectorAll('.order-card').length,
    inv: document.querySelectorAll('.inv-chip').length
  };
});

console.log(JSON.stringify({ info, errors }, null, 2));
await browser.close();
