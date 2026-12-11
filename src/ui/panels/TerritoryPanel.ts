import { big, fmtInt, gte } from '../../core/bignum';
import { earnedAtLeast } from '../../core/formulas';
import { pioneerDiscount } from '../../core/gathering';
import {
  expandMap,
  expandPen,
  mapUpgrade,
  penCapacity,
  penUpgradeCost,
  PEN_MAX_LEVEL
} from '../../core/actions';
import { bus, toast } from '../../core/bus';
import { ANIMAL_LIST } from '../../data/animals';
import { layoutOf, MAX_TIER, MAP_TIERS } from '../../data/layout';
import { button, div, listCard } from '../dom';
import { openSpecialistPanel } from './SpecialistPanel';
import type { ModalHost } from '../Modal';
import type { AnimalId, GameState } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 领地面板：地图扩张 + 畜栏扩建 */
export function openTerritoryPanel(
  host: ModalHost,
  state: GameState,
  sim: Simulation,
  onChanged?: () => void
): void {
  const body = div('list');

  const mapCard = div('list-card');
  const mapInfo = div('info');
  const mapName = div('name', '');
  const mapDesc = div('desc', '');
  mapInfo.append(mapName, mapDesc);
  const mapBtn = button('扩张', 'btn btn--sm btn--green', () => {
    const res = expandMap(state);
    if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? '🏞️' : undefined);
    if (res.ok) {
      bus.emit('world:rebuild');
      onChanged?.();
    }
    refresh();
  });
  mapCard.append(div('thumb', '🏞️'), mapInfo, mapBtn);
  body.appendChild(mapCard);

  const tierStrip = div('tier-strip');
  const tierNodes = MAP_TIERS.map((t) => {
    const n = div('tier-node', `${t.tier + 1}`);
    n.title = `${t.name} · ${t.gridW}×${t.gridH}\n${t.theme}\n解锁：${t.features.join('、')}`;
    tierStrip.appendChild(n);
    return n;
  });
  body.appendChild(tierStrip);

  body.appendChild(div('section-title', '🐾 畜栏扩建 · 每级 +4 容量'));

  const penRows: Array<{
    id: AnimalId;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    btn: HTMLButtonElement;
    card: HTMLElement;
  }> = [];

  for (const def of ANIMAL_LIST) {
    const nameEl = div('name', def.name);
    const descEl = div('desc', '');
    const btn = button('扩建', 'btn btn--sm');
    const card = listCard({ thumb: def.icon, name: def.name, desc: '', actions: [btn] });
    const info = card.querySelector('.info')!;
    info.innerHTML = '';
    info.append(nameEl, descEl);
    body.appendChild(card);
    penRows.push({ id: def.id, nameEl, descEl, btn, card });

    btn.addEventListener('click', () => {
      const res = expandPen(state, def.id);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? '🐾' : undefined);
      refresh();
    });
  }

  const refresh = () => {
    const s = state;
    const layout = layoutOf(s);
    const up = mapUpgrade(s);

    mapName.textContent = `当前领地 · ${layout.name}（${layout.tier + 1}/${MAX_TIER + 1}）`;
    if (!up.next) {
      mapDesc.innerHTML = '已扩张到最大规模。湖泊、河流与群山尽归你所有。';
      mapBtn.textContent = '已最大';
      mapBtn.disabled = true;
      mapBtn.classList.remove('btn--green');
    } else {
      const earnedOK = earnedAtLeast(s, up.next.unlockEarned);
      const goldOK = gte(s.gold, big(up.price));
      const off = pioneerDiscount(s);
      const slots = Object.keys(up.next.buildingSlots).length;
      mapDesc.innerHTML =
        `下一站：<b>${up.next.name}</b>（${up.next.theme}）· ${up.next.gridW}×${up.next.gridH} · ${slots} 个工坊位<br/>` +
        `<span style="opacity:.82">区域解锁：${up.next.features.join(' · ')}</span><br/>` +
        `<span style="opacity:.8">${earnedOK ? '✅' : '🔒'} 累计 ${fmtInt(up.next.unlockEarned)} 金 · ${goldOK ? '✅' : '🔒'} 花费 ${fmtInt(up.price)} 金` +
        (off > 0 ? `（🪓 开荒折扣 -${Math.round(off * 100)}%）` : '') +
        `</span>`;
      mapBtn.textContent = earnedOK ? `扩张 ${fmtInt(up.price)}` : '未解锁';
      mapBtn.disabled = !up.ready;
      mapBtn.classList.toggle('btn--green', up.ready);
    }

    tierNodes.forEach((n, i) => {
      n.classList.toggle('active', i === layout.tier);
      n.classList.toggle('done', i < layout.tier);
    });

    for (const row of penRows) {
      const def = ANIMAL_LIST.find((d) => d.id === row.id)!;
      const lv = s.penLevel[row.id] ?? 0;
      const area = layout.pens[row.id];
      const owned = s.animals.filter((a) => a.type === row.id).length;
      const cap = penCapacity(s, row.id);
      const cost = penUpgradeCost(s, row.id);
      const full = lv >= PEN_MAX_LEVEL;
      const noSpace = !area;
      const can = !noSpace && !full && earnedAtLeast(s, def.unlockEarned) && gte(s.gold, big(cost));

      row.nameEl.textContent = `${def.name}畜栏 Lv.${lv}`;
      row.descEl.innerHTML = noSpace
        ? `🔒 扩张地图后开放 ${def.name} 区`
        : `容纳 <b>${owned}/${cap}</b> 只 · ${full ? '已达最大规模' : `升级后 +4 容量 · ${fmtInt(cost)} 金`}`;
      row.card.classList.toggle('locked', noSpace || !earnedAtLeast(s, def.unlockEarned));
      row.btn.textContent = noSpace ? '需扩地' : full ? '已满级' : `扩建 ${fmtInt(cost)}`;
      row.btn.disabled = !can;
    }
  };

  host.open({
    title: '🏞️ 领地与扩建',
    sub: '扩张地图会解锁新的农田、工坊位、畜栏与地形',
    body,
    footer: button('🧚 专职精灵', 'btn btn--sm btn--green', () => {
      host.close();
      openSpecialistPanel(host, state, sim);
    }),
    update: refresh
  });
  refresh();
  void sim;
}
