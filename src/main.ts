import './style.css';
import Phaser from 'phaser';
import { big, fmt } from './core/bignum';
import { loadState, saveState } from './core/save';
import { Simulation } from './core/simulation';
import { offlineCapHours } from './core/formulas';
import { bus, toast } from './core/bus';
import { RanchScene } from './game/scenes/RanchScene';
import { Hud } from './ui/Hud';
import { ModalHost } from './ui/Modal';
import { OrdersPanel } from './ui/OrdersPanel';
import { Toaster } from './ui/Toast';
import { button, div } from './ui/dom';
import { openBuildingPanel } from './ui/panels/BuildingPanel';

/* ============================================================
   启动流程：读档 → 离线结算 → 启动渲染 → 挂载 UI
   ============================================================ */

const { state, fresh } = loadState();
const sim = new Simulation(state);

const uiRoot = document.getElementById('ui-root')!;
const toaster = new Toaster(uiRoot);
const host = new ModalHost(uiRoot);

// 离线结算（页面加载时）
let offlineReport: { seconds: number; gold: number } | null = null;
if (!fresh) {
  const elapsed = (Date.now() - state.lastSeen) / 1000;
  const cap = offlineCapHours(state) * 3600;
  if (elapsed > 30) {
    const res = sim.runOffline(elapsed, cap);
    offlineReport = res;
    state.lastOffline = { seconds: res.seconds, gold: res.gold, at: Date.now() };
  }
}
saveState(state);

const hud = new Hud(uiRoot, state, sim, host);
const orders = new OrdersPanel(uiRoot, state, sim);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  transparent: true,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: window.innerWidth,
    height: window.innerHeight
  },
  scene: [new RanchScene(state, sim)]
});

game.events.once('ranch-ready', () => {
  document.getElementById('boot-screen')?.classList.add('hide');

  if (fresh) {
    window.setTimeout(() => toast('欢迎来到星辉牧场，点击农田开始收获吧', 'good', '🌱'), 500);
  }

  if (offlineReport && offlineReport.gold > 0.5) {
    const mins = Math.floor(offlineReport.seconds / 60);
    const timeText = mins >= 60 ? `${Math.floor(mins / 60)} 小时 ${mins % 60} 分` : `${mins} 分钟`;
    const body = div('');
    body.innerHTML = `
      <div style="font-size:12.5px;line-height:1.9;color:#5a3a24;">
        你离开了大约 <b>${timeText}</b>（结算上限 ${offlineCapHours(state)} 小时）。<br/>
        牧场与工坊自动运转，为你赚取了
        <b style="color:#c8892a;font-size:16px;">+${fmt(big(offlineReport.gold))}</b>
        金币。
      </div>
    `;
    host.open({
      title: '🌙 离线结算',
      sub: '牧场从未停止运转',
      body,
      footer: button('开心收下', 'btn btn--green', () => host.close())
    });
  }
});

/* ---------------- 定时刷新 UI ---------------- */
window.setInterval(() => {
  hud.update();
  orders.update();
}, 160);

/* ---------------- 自动存档 ---------------- */
window.setInterval(() => saveState(state), 5000);
window.addEventListener('pagehide', () => saveState(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveState(state);
});

/* ---------------- 事件桥接 ---------------- */
bus.on('ui:open-buildings', () => {
  openBuildingPanel(host, state, sim);
});

bus.on('order:claimed', () => {
  hud.update(true);
  orders.refresh();
});

/* 开发期调试入口 */
if (import.meta.env.DEV) {
  void import('./core/actions').then((actions) => {
    (window as unknown as Record<string, unknown>).__ranch = { state, sim, game, hud, host, actions };
  });
}
