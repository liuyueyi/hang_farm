import { div } from '../dom';
import type { ModalHost } from '../Modal';
import type { GameState } from '../../core/types';

/** 玩法说明 */
export function openHelpPanel(host: ModalHost, state: GameState): void {
  const body = div('');
  body.innerHTML = `
    <style>
      .help-sec { margin-bottom: 12px; }
      .help-sec h4 { margin: 0 0 4px; font-size: 12.5px; color: #5a3a24; letter-spacing: .04em; }
      .help-sec p, .help-sec li { font-size: 11.5px; line-height: 1.7; color: #6b5540; margin: 2px 0; }
      .help-sec b { color: #3f7a2c; }
      .help-sec ul { margin: 2px 0 0; padding-left: 16px; }
      .help-key { display:inline-block; padding:0 5px; border:1px solid #cbb18a; border-radius:4px; background:#fff8e8; font-family:monospace; font-size:10.5px; }
    </style>
    <div class="help-sec">
      <h4>🎯 目标</h4>
      <p>把一片荒地经营成星辉牧场。通过「丰收庆典」重置本轮进度，换取<b>永久星光天赋</b>，一轮比一轮更快。</p>
    </div>
    <div class="help-sec">
      <h4>🖱️ 操作</h4>
      <ul>
        <li>拖拽画面平移，滚轮缩放，右下角 <span class="help-key">🎯</span> 回到中心。</li>
        <li>点击<b>成熟的农田</b>立即收获，并自动补种当前选中的作物。</li>
        <li>点击<b>空地</b>播种；点击<b>动物</b>抚摸，缩短下一次产出。</li>
        <li>点击<b>工坊</b>查看加工详情。</li>
      </ul>
    </div>
    <div class="help-sec">
      <h4>🔁 核心循环</h4>
      <p>农田与动物产出原料 → 精灵搬运到工坊 → 工坊加工成成品 → 自动出售或交付订单。</p>
      <p>订单的金币收益远高于直接出售，还可能奖励 <b>⭐星光</b>，优先完成。</p>
    </div>
    <div class="help-sec">
      <h4>🚩 地图扩张</h4>
      <p>牧场东边与南边那片<b>灰绿色的荒野</b>就是可以开垦的新土地。地图东南角有一顶帐篷和一块木牌，<b>点它</b>就能打开领地扩张面板；底部「🏞️ 领地」按钮也是同一个入口。</p>
      <p>扩张需要<b>累计收入</b>达标 + 一笔金币，扩张后农田、工坊位、畜栏和地形都会一起变大：<br/>
      青草小筑 → 溪畔牧场 → 星辉庄园 → 翠林秘境 → 金穗原野（共 5 级）。</p>
    </div>
    <div class="help-sec">
      <h4>🧚 专职精灵</h4>
      <p>和搬运货物的牧场精灵不同，专职精灵<b>常驻在某个据点持续采集</b>，不需要投料：</p>
      <ul>
        <li><b>🪓 开荒精灵</b>：站在边界营地砍树，产出木材，并每级降低 5% 领地扩张花费。</li>
        <li><b>🎣 渔夫精灵</b>：守在池塘边捕鱼，鲜鱼可卖或做成鱼罐头。</li>
        <li><b>⛏️ 矿工精灵</b>：在山脚凿矿，矿石与木材在锻造坊熔成铁锭。</li>
        <li><b>🏹 猎人精灵</b>：在森林里狩猎，带回兽肉，每 3 次额外获得兽皮。</li>
      </ul>
      <p>点击地图上的精灵，或底部「🧚 精灵」按钮，可以招募与升级。左侧的四个小方块显示他们的等级与采集进度。</p>
    </div>
    <div class="help-sec">
      <h4>🖥️ 界面太挤？</h4>
      <p>右下角 <span class="help-key">👁</span> 可以切换<b>极简界面</b>，只保留核心数值与操作栏；点击仓库标题可以折叠仓库，点击订单标题可以折叠订单板。</p>
    </div>
    <div class="help-sec">
      <h4>🌦️ 天气</h4>
      <p>晴朗 / 细雨 / 微风 / 星夜 / 丰收季会轮换，分别影响生长速度、加工速度、售价与工人速度。星夜适合加工，细雨适合种植。</p>
    </div>
    <div class="help-sec">
      <h4>💡 小贴士</h4>
      <ul>
        <li>早期多雇精灵：他们是唯一能自动收获与投料的单位。</li>
        <li>工坊原料由精灵搬运，工坊越多，需要的精灵越多。</li>
        <li>关闭某种成品的「自动出售」，可以把它留给高价订单。</li>
        <li>离线也会结算收益，上限 8 小时，可用「星辉余韵」提升。</li>
        <li>先招开荒精灵再扩张，能省下一笔不小的金币。</li>
      </ul>
    </div>
    <div class="help-sec">
      <h4>📊 当前统计</h4>
      <p>累计收获 <b>${state.stats.harvested}</b> 次 · 加工 <b>${state.stats.crafted}</b> 次 · 完成订单 <b>${state.stats.orders}</b> 单 · 转生 <b>${state.stats.prestiges}</b> 次</p>
    </div>
  `;

  host.open({
    title: '❓ 玩法说明',
    sub: '2.5D 像素牧场放置经营',
    body
  });
}
