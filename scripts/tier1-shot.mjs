// 生成溪畔牧场（Tier 1）展示图：河流 + 湖泊 + 山 + 9 座工坊
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

await page.evaluate(async () => {
  const r = window.__ranch;
  const st = r.state;
  const big = (n) => {
    const e = Math.floor(Math.log10(Math.max(1, n)));
    return { m: n / Math.pow(10, e), e };
  };
  st.gold = big(5e6);
  st.stats.earned = big(1e7);
  r.actions.expandMap(st);
  st.gold = big(5e6);
  const layout = (await import('/src/data/layout.ts')).getLayout(1);
  while (st.plots.length < 12) r.actions.expandPlot(st);
  for (const b of ['bakeries', 'mill', 'loom', 'tailor', 'dairy', 'creamery', 'apiary', 'cannery', 'starworks']) {
    const id = b === 'bakeries' ? 'bakery' : b;
    if (layout.buildingSlots[id]) r.actions.buildOrUpgrade(st, id);
  }
  for (const a of ['chicken', 'sheep', 'cow', 'bee', 'duck']) {
    for (let i = 0; i < 6; i++) r.actions.buyAnimal(st, a);
  }
});

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(4000);
await page.screenshot({ path: 'docs/screenshots/expanded-tier1.png' });
console.log(JSON.stringify({ errors }));
await browser.close();
