/* 验证移动实体不再穿模：工人不进入障碍格，动物不出栏/不踩水，角色深度与脚底锚点一致 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('tmp/screenshots', { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2400);

// 造一个障碍密集的场景：建满工坊、放满牲畜，并让工人从远处去最远的工坊
await page.evaluate(() => {
  const r = window.__ranch;
  const st = r.state;
  st.gold = { m: 1, e: 12 };
  st.stats.earned = { m: 1, e: 12 };
  for (const id of ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'starworks']) {
    r.actions.buildOrUpgrade(st, id);
  }
  st.inventory.wheat = 999;
  st.inventory.corn = 999;
  st.inventory.egg = 999;
  for (const type of ['chicken', 'sheep', 'cow', 'bee']) {
    for (let i = 0; i < 3; i++) r.actions.buyAnimal(st, type);
  }
  const w = st.workers[0];
  if (w) {
    w.gx = 2.5;
    w.gy = 6.5;
    w.phase = 'toBuilding';
    w.targetId = st.buildings.findIndex((b) => b.id === 'starworks');
  }
});

const sample = async () => page.evaluate(async () => {
  const { getLayout } = await import('/src/data/layout.ts');
  const { buildTerrain } = await import('/src/core/terrain.ts');
  const { buildNavGrid, blockedAt } = await import('/src/core/navigation.ts');
  const { tileCenter } = await import('/src/game/world/IsoGrid.ts');
  const r = window.__ranch;
  const st = r.state;
  const layout = getLayout(st.mapTier);
  const nav = buildNavGrid(layout, buildTerrain(layout), st.buildings.map((b) => b.id));
  const scene = r.game.scene.getScene('Ranch');
  const sprites = scene.children.list;
  const bad = [];

  const workerSprites = sprites.filter((o) => o.texture?.key?.startsWith('worker_'));
  for (const w of st.workers) {
    if (blockedAt(nav, w.gx, w.gy)) bad.push(`worker${w.id} in blocked cell ${w.gx.toFixed(2)},${w.gy.toFixed(2)}`);
  }
  for (const img of workerSprites) {
    const expected = st.workers.map((w) => tileCenter(w.gx, w.gy).y);
    if (!expected.some((y) => Math.abs(img.depth - y) < 0.6)) {
      bad.push(`worker sprite depth ${img.depth} not aligned with any worker`);
    }
  }
  for (let i = 0; i < st.animals.length; i++) {
    const a = st.animals[i];
    const z = layout.pens[a.type];
    if (!z) continue;
    if (a.gx < z.gx || a.gx > z.gx + z.w || a.gy < z.gy || a.gy > z.gy + z.h) {
      bad.push(`animal${i} out of pen ${a.gx.toFixed(2)},${a.gy.toFixed(2)}`);
    }
    if (blockedAt(nav, a.gx, a.gy)) bad.push(`animal${i} in blocked cell`);
    const hit = sprites.find((o) => o.getData?.('hit')?.kind === 'animal' && o.getData('hit').id === i);
    if (hit) {
      const expected = tileCenter(a.gx, a.gy).y;
      if (Math.abs(hit.depth - expected) > 0.6) bad.push(`animal${i} depth ${hit.depth} != ${expected}`);
    }
  }
  return bad;
});

const violations = [];
for (let i = 0; i < 28; i++) {
  violations.push(...(await sample()));
  await page.waitForTimeout(220);
}

await page.evaluate(() => {
  const s = window.__ranch.game.scene.getScene('Ranch');
  const cam = s.cameras.main;
  cam.setZoom(2.4);
  cam.centerOn(360, 220);
});
await page.waitForTimeout(700);
await page.screenshot({ path: 'tmp/screenshots/clip-after.png' });

const unique = [...new Set(violations)];
console.log(JSON.stringify({ samples: 28, violations: unique.slice(0, 20), violationCount: unique.length, errors }, null, 2));
await browser.close();
