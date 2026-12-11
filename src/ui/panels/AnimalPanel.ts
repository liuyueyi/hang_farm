import { big, fmtInt, gte } from '../../core/bignum';
import { animalCost, animalOwned, earnedAtLeast } from '../../core/formulas';
import { buyAnimal, penCapacity } from '../../core/actions';
import { toast } from '../../core/bus';
import { ANIMAL_LIST } from '../../data/animals';
import { layoutOf } from '../../data/layout';
import { button, div, listCard } from '../dom';
import type { ModalHost } from '../Modal';
import type { AnimalId, GameState } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 动物购买面板 */
export function openAnimalPanel(host: ModalHost, state: GameState, sim: Simulation): void {
  const body = div('list');
  const rows: Array<{
    id: AnimalId;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    btn: HTMLButtonElement;
    card: HTMLElement;
  }> = [];

  for (const def of ANIMAL_LIST) {
    const nameEl = div('name', def.name);
    const descEl = div('desc');
    const btn = button('买入', 'btn btn--sm btn--green');
    const card = listCard({
      thumb: def.icon,
      name: def.name,
      desc: '',
      actions: [btn]
    });
    // 替换 name/desc 节点，方便后续原地刷新
    const info = card.querySelector('.info')!;
    info.innerHTML = '';
    info.append(nameEl, descEl);
    body.appendChild(card);
    rows.push({ id: def.id, nameEl, descEl, btn, card });
  }

  const update = () => {
    for (const row of rows) {
      const def = ANIMAL_LIST.find((d) => d.id === row.id)!;
      const owned = animalOwned(state, def.id);
      const unlocked = earnedAtLeast(state, def.unlockEarned);
      const cost = animalCost(def, owned);
      const layout = layoutOf(state);
      const hasPen = !!layout.pens[def.id];
      const cap = penCapacity(state, def.id);
      const full = owned >= cap;
      row.nameEl.textContent = `${def.name} ×${owned}`;
      row.descEl.innerHTML = !unlocked
        ? `🔒 累计赚取 <b>${fmtInt(def.unlockEarned)}</b> 金币解锁`
        : !hasPen
          ? `每 <b>${def.interval}s</b> 产出 ${def.qty}${def.icon} · 🔒 需扩张地图开放畜栏`
          : `每 <b>${def.interval}s</b> 产出 ${def.qty}${def.icon} · 上限 <b>${cap}</b> 只（可在「领地」扩建）`;
      row.card.classList.toggle('locked', !unlocked);
      row.btn.textContent = full ? '已满' : unlocked ? `买入 ${fmtInt(cost)}` : '未解锁';
      row.btn.disabled = !unlocked || !hasPen || full || !gte(state.gold, big(cost));
      row.btn.textContent = !hasPen ? '需扩地' : full ? '已满' : `买入 ${fmtInt(cost)}`;
    }
  };

  for (const row of rows) {
    row.btn.addEventListener('click', () => {
      const res = buyAnimal(state, row.id);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? '🐣' : undefined);
      update();
    });
  }

  host.open({
    title: '🐄 牧场动物',
    sub: '动物会持续产出原料，是加工链的源头',
    body,
    update
  });
  void sim;
}
