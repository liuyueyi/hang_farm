import { fmt, fmtInt } from '../../core/bignum';
import { doPrestige, buyPerk } from '../../core/actions';
import { nextStarGold, pendingStars, perkUpgradeCost } from '../../core/formulas';
import { toast, bus } from '../../core/bus';
import { PERK_LIST } from '../../data/perks';
import { button, div } from '../dom';
import type { ModalHost } from '../Modal';
import type { GameState, PerkId } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 丰收庆典（转生）与永久天赋 */
export function openPrestigePanel(host: ModalHost, state: GameState, sim: Simulation): void {
  const body = div('');

  const summary = div('list-card');
  summary.style.marginBottom = '10px';
  const sumInfo = div('info');
  const sumTitle = div('name', '本轮牧场');
  const sumDesc = div('desc', '');
  sumInfo.append(sumTitle, sumDesc);
  summary.appendChild(sumInfo);

  const prestigeBtn = button('举办庆典', 'btn btn--purple');
  prestigeBtn.style.cssText = 'width:100%;justify-content:center;padding:11px 14px;font-size:14px;';
  const note = div('', '');
  note.style.cssText = 'font-size:11px;color:var(--ink-soft);margin:8px 0 12px;line-height:1.6;';

  let armed = false;
  let armTimer = 0;

  const resetArm = () => {
    armed = false;
    window.clearTimeout(armTimer);
    update();
  };

  prestigeBtn.addEventListener('click', () => {
    const gain = pendingStars(state);
    if (gain <= 0) return;
    if (!armed) {
      armed = true;
      prestigeBtn.textContent = '⚠️ 再次点击确认重置';
      armTimer = window.setTimeout(resetArm, 3500);
      return;
    }
    window.clearTimeout(armTimer);
    armed = false;
    const res = doPrestige(state);
    if (!res.ok) {
      toast(res.msg ?? '无法转生', 'bad');
      return;
    }
    toast(res.msg ?? '庆典完成', 'good', '🎪');
    bus.emit('world:rebuild');
    host.close();
  });

  const perkWrap = div('perk-grid');
  const perkRows: Array<{ id: PerkId; lvEl: HTMLElement; descEl: HTMLElement; btn: HTMLButtonElement }> = [];

  for (const def of PERK_LIST) {
    const perk = div('perk');
    const ico = div('ico', def.icon);
    const info = div('p-info');
    const nameEl = div('p-name', def.name);
    const descEl = div('p-desc', '');
    info.append(nameEl, descEl);
    const lvEl = div('p-lv', 'Lv.0');
    const btn = button('升级', 'btn btn--sm btn--purple');
    perk.append(ico, info, lvEl, btn);
    perkWrap.appendChild(perk);

    btn.addEventListener('click', () => {
      const res = buyPerk(state, def.id);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', '⭐');
      update();
    });

    perkRows.push({ id: def.id, lvEl, descEl, btn });
  }

  const update = () => {
    const gain = pendingStars(state);
    sumDesc.innerHTML =
      `金币 <b>${fmt(state.gold)}</b> · 已转生 <b>${state.prestige}</b> 次 · 持有 <b>${fmtInt(state.stars)}</b> ⭐<br/>` +
      `下一颗星光需要 <b>${fmt(nextStarGold(state))}</b> 金币`;
    prestigeBtn.textContent = armed
      ? '⚠️ 再次点击确认重置'
      : gain > 0
        ? `举办庆典 · +${gain} ⭐`
        : '金币不足，暂无可获得星光';
    prestigeBtn.disabled = gain <= 0;
    note.innerHTML =
      '庆典会重置：金币、农田、动物、工坊、工人、库存与工具等级。<br/>' +
      '永久保留：<b>星光</b>、<b>天赋等级</b>、累计统计与订单历史。';

    for (const row of perkRows) {
      const def = PERK_LIST.find((p) => p.id === row.id)!;
      const lv = state.perks[row.id];
      const cost = perkUpgradeCost(state, row.id);
      const maxed = lv >= def.max;
      row.lvEl.textContent = `Lv.${lv}`;
      row.descEl.innerHTML = `${def.desc}<br/><b>${def.effect(lv)}</b>`;
      row.btn.textContent = maxed ? '已满级' : `${cost} ⭐`;
      row.btn.disabled = maxed || state.stars < cost;
    }
  };

  const wrap = div('');
  wrap.append(summary, prestigeBtn, note, div('panel-title', '✨ 星光天赋（永久）'), perkWrap);
  body.appendChild(wrap);

  host.open({
    title: '🎪 丰收庆典',
    sub: '用本轮积累的金币换取永久星光',
    body,
    update
  });
  void sim;
}
