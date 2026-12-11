import { big, fmt, fmtInt, gte } from '../../core/bignum';
import { buildingCost, buildingRate, earnedAtLeast } from '../../core/formulas';
import { buildOrUpgrade } from '../../core/actions';
import { toast } from '../../core/bus';
import { BUILDING_LIST, GOODS } from '../../data/buildings';
import { getLayout, layoutOf } from '../../data/layout';
import { itemLabel } from '../../data/labels';
import { button, div, listCard } from '../dom';
import type { ModalHost } from '../Modal';
import type { BuildingId, GameState } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 工坊建造 / 升级面板 */
export function openBuildingPanel(host: ModalHost, state: GameState, sim: Simulation): void {
  const body = div('list');
  const rows: Array<{
    id: BuildingId;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    btn: HTMLButtonElement;
    card: HTMLElement;
  }> = [];

  for (const def of BUILDING_LIST) {
    const nameEl = div('name', def.name);
    const descEl = div('desc');
    const btn = button('建造', 'btn btn--sm');
    const card = listCard({ thumb: def.icon, name: def.name, desc: '', actions: [btn] });
    const info = card.querySelector('.info')!;
    info.innerHTML = '';
    info.append(nameEl, descEl);
    body.appendChild(card);
    rows.push({ id: def.id, nameEl, descEl, btn, card });
  }

  const update = () => {
    for (const row of rows) {
      const def = BUILDING_LIST.find((d) => d.id === row.id)!;
      const built = state.buildings.find((b) => b.id === def.id);
      const level = built?.level ?? 0;
      const unlocked = earnedAtLeast(state, def.unlockEarned);
      const layout = layoutOf(state);
      const hasSlot = !!layout.buildingSlots[def.id];
      const needTier = def.needTier;
      const cost = buildingCost(def, level);
      const full = !!built && level >= def.maxLevel;

      const inputs = def.inputs
        .map((i) => `${i.qty}${itemLabel(i.id)}`)
        .join(' + ');
      const out = GOODS[def.output];

      row.nameEl.textContent = built ? `${def.name} Lv.${level}` : def.name;
      if (!unlocked) {
        row.descEl.innerHTML = `🔒 累计赚取 <b>${fmtInt(def.unlockEarned)}</b> 金币解锁`;
      } else if (!hasSlot) {
        row.descEl.innerHTML = `🔒 需要扩张到「${getLayout(needTier).name}」才能建造`;
      } else {
        const rate = built ? buildingRate(state, def.id) : 0;
        row.descEl.innerHTML = `${inputs} → ${out.icon}${out.name} · ${def.craftTime}s${
          built ? ` · 约 <b>${fmt(big(rate))}</b>/s` : ''
        }<br/><span style="opacity:.7">${def.desc}</span>`;
      }
      row.card.classList.toggle('locked', !unlocked || !hasSlot);
      row.btn.textContent = !hasSlot ? '需扩地' : full ? '已满级' : built ? `升级 ${fmtInt(cost)}` : `建造 ${fmtInt(cost)}`;
      row.btn.disabled = !unlocked || !hasSlot || full || !gte(state.gold, big(cost));
    }
  };

  for (const row of rows) {
    row.btn.addEventListener('click', () => {
      const res = buildOrUpgrade(state, row.id);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? '🏗️' : undefined);
      update();
    });
  }

  host.open({
    title: '🏗️ 工坊',
    sub: '工人会把原料送进工坊，加工后自动出售',
    body,
    update
  });
  void sim;
}
