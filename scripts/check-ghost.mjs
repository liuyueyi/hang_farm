import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
const r = await p.evaluate(() => {
  const game = window.__ranch.game;
  const scene = game.scene.getScene('Ranch');
  const all = scene.children.list;
  const containers = all.filter((o) => o.type === 'Container');
  return {
    total: all.length,
    containers: containers.length,
    containerInfo: containers.slice(0, 12).map((c) => ({
      x: Math.round(c.x), y: Math.round(c.y), visible: c.visible,
      alpha: c.alpha, depth: c.depth, children: c.list?.length ?? 0
    }))
  };
});
console.log(JSON.stringify(r, null, 2));
await b.close();
