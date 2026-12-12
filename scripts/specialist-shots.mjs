import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('docs/screenshots', { recursive: true });

const URL = process.env.RANCH_URL || 'http://127.0.0.1:5175/';
const browser = await chromium.launch();
const errors = [];

async function open(width = 1440, height = 900) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4200);
  return page;
}

/* 0) 新玩家首屏：动态目标引导 + 清爽起始牧场 */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'docs/screenshots/start-guide.png' });
  await page.close();
}

/* 1) 开荒营地：T0 起始，营地木牌 + 木桩 + 雾地 + 开荒精灵 */
{
  const page = await open();
  await page.evaluate(() => {
    const r = window.__ranch;
    r.state.gold = { m: 1, e: 6 };
    r.state.stats.earned = { m: 1, e: 6 };
    r.actions.hireSpecialist(r.state, 'pioneer');
    for (let i = 0; i < 120; i++) r.sim.step(0.2);
  });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'docs/screenshots/frontier-camp.png' });
  await page.close();
}

/* 2) 专职精灵面板（四类全开，等级各异）+ 满级全景 */
{
  const page = await open();
  await page.evaluate(() => {
    const r = window.__ranch;
    r.state.gold = { m: 1, e: 18 };
    r.state.stats.earned = { m: 1, e: 18 };
    for (let i = 0; i < 4; i++) r.actions.expandMap(r.state);
    for (let i = 0; i < 60; i++) r.actions.expandPlot(r.state);
    for (const id of ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'starworks', 'smokehouse', 'fishery', 'forge']) {
      r.actions.buildOrUpgrade(r.state, id);
      r.actions.buildOrUpgrade(r.state, id);
    }
    for (const [id, n] of [['chicken', 8], ['sheep', 8], ['cow', 8], ['bee', 8], ['duck', 6], ['pig', 6], ['turkey', 6]]) {
      for (let i = 0; i < n; i++) r.actions.buyAnimal(r.state, id);
    }
    for (let i = 0; i < 6; i++) r.actions.hireWorker(r.state);
    for (const id of ['pioneer', 'fisher', 'miner', 'hunter']) r.actions.hireSpecialist(r.state, id);
    for (let i = 0; i < 3; i++) r.actions.upgradeSpecialist(r.state, 'pioneer');
    r.actions.upgradeSpecialist(r.state, 'fisher');
    r.actions.setCrop(r.state, 'wheat');
    r.state.plots.forEach((_, i) => r.actions.plantPlot(r.state, i, 'wheat'));
    for (let i = 0; i < 400; i++) r.sim.step(0.2);
    r.state.playTime = 95;
    r.state.weather.id = 'sunny';
    r.state.weather.remaining = 60;
    const scene = r.game.scene.getScenes(true)[0];
    scene.rebuildWorld();
    scene.cameras.main.setZoom(0.7);
    scene.rig.center();
  });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: 'docs/screenshots/tier4-full.png' });

  await page.evaluate(() => window.__ranch.hud.openSpecialists());
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/screenshots/specialists-panel.png' });
  await page.close();
}

/* 3) 领地面板（含开荒折扣） */
{
  const page = await open();
  await page.evaluate(() => {
    const r = window.__ranch;
    r.state.gold = { m: 1, e: 6 };
    r.state.stats.earned = { m: 1, e: 6 };
    r.actions.hireSpecialist(r.state, 'pioneer');
    for (let i = 0; i < 3; i++) r.actions.upgradeSpecialist(r.state, 'pioneer');
  });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__ranch.hud.openTerritory());
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/screenshots/territory.png' });
  await page.close();
}

/* 4) 极简模式：内容多时的清爽布局 */
{
  const page = await open();
  await page.evaluate(() => {
    const r = window.__ranch;
    r.state.gold = { m: 1, e: 18 };
    r.state.stats.earned = { m: 1, e: 18 };
    for (let i = 0; i < 4; i++) r.actions.expandMap(r.state);
    for (let i = 0; i < 10; i++) r.actions.expandPlot(r.state);
    for (const id of ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'smokehouse', 'fishery', 'forge']) {
      r.actions.buildOrUpgrade(r.state, id);
      r.actions.buildOrUpgrade(r.state, id);
    }
    for (const id of ['pioneer', 'fisher', 'miner', 'hunter']) r.actions.hireSpecialist(r.state, id);
    for (let i = 0; i < 200; i++) r.sim.step(0.2);
    r.state.settings.hudLite = true;
    r.game.scene.getScenes(true)[0].rebuildWorld();
  });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__ranch.hud.refresh && window.__ranch.hud.refresh());
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/screenshots/hud-lite.png' });
  await page.close();
}

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
