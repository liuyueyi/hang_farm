import { big, fmt, fmtInt, gte } from '../../core/bignum';
import { earnedAtLeast } from '../../core/formulas';
import { hireSpecialist, mapUpgrade } from '../../core/actions';
import { pioneerDiscount, specialistCost, specialistRate } from '../../core/gathering';
import { toast } from '../../core/bus';
import { SPECIALIST_LIST } from '../../data/specialists';
import { RAW_META } from '../../data/animals';
import { getLayout, layoutOf } from '../../data/layout';
import { button, div, listCard } from '../dom';
import type { ModalHost } from '../Modal';
import type { GameState, SpecialistId } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 专职精灵面板：招募 / 升级 / 查看据点与产出 */
export function openSpecialistPanel(
  host: ModalHost,
  state: GameState,
  sim: Simulation,
  focus?: SpecialistId
): void {
  const body = div('list');

  const intro = div('spec-intro');
  intro.innerHTML =
    '专职精灵常驻在地图的某个据点，不需要搬运，<b>持续采集</b>野外素材。<br/>' +
    '开荒精灵还会替你砍倒边界的树，并<b>降低领地扩张花费</b>。';
  body.appendChild(intro);

  const rows: Array<{
    id: SpecialistId;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    btn: HTMLButtonElement;
    card: HTMLElement;
  }> = [];

  for (const def of SPECIALIST_LIST) {
    const nameEl = div('name', def.name);
    const descEl = div('desc');
    const btn = button('招募', 'btn btn--sm btn--green');
    const card = listCard({ thumb: def.icon, name: def.name, desc: '', actions: [btn] });
    const info = card.querySelector('.info')!;
    info.innerHTML = '';
    info.append(nameEl, descEl);
    body.appendChild(card);
    rows.push({ id: def.id, nameEl, descEl, btn, card });

    btn.addEventListener('click', () => {
      const res = hireSpecialist(state, def.id);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? def.icon : undefined);
      refresh();
    });
  }

  const refresh = () => {
    const s = state;
    const tier = layoutOf(s).tier;

    for (const row of rows) {
      const def = SPECIALIST_LIST.find((d) => d.id === row.id)!;
      const rec = s.specialists[row.id];
      const lv = rec?.level ?? 0;
      const maxed = lv >= def.maxLevel;
      const tierOK = tier >= def.needTier;
      const earnedOK = earnedAtLeast(s, def.unlockEarned);
      const cost = specialistCost(def.id, lv);
      const can = !maxed && tierOK && earnedOK && gte(s.gold, big(cost));

      row.nameEl.textContent = lv > 0 ? `${def.name} Lv.${lv}` : def.name;

      const meta = RAW_META[def.item];
      const rate = specialistRate(s, def.id);
      const extraText = def.extra
        ? ` · 每 ${def.extra.every} 次额外 +1 ${RAW_META[def.extra.id].icon}${RAW_META[def.extra.id].name}`
        : '';

      if (!tierOK) {
        row.descEl.innerHTML = `🔒 需要先扩张到「${getLayout(def.needTier).name}」`;
      } else if (!earnedOK) {
        row.descEl.innerHTML = `🔒 累计赚取 <b>${fmtInt(def.unlockEarned)}</b> 金币后解锁`;
      } else if (lv === 0) {
        row.descEl.innerHTML =
          `每 ${def.interval}s 采集 1 ${meta.icon}${meta.name}${extraText}<br/>` +
          `<span style="opacity:.75">${def.hint}</span>`;
      } else {
        row.descEl.innerHTML =
          `产出 <b>${rate.toFixed(1)}</b> ${meta.icon}/s · 单次 +${Math.round(def.qty * (1 + (lv - 1) * 0.45))}${extraText}<br/>` +
          `<span style="opacity:.75">${def.hint}</span>`;
      }

      row.card.classList.toggle('locked', !tierOK || !earnedOK);
      row.btn.textContent = maxed ? '已满级' : lv === 0 ? `招募 ${fmtInt(cost)}` : `升级 ${fmtInt(cost)}`;
      row.btn.disabled = !can;
      row.btn.classList.toggle('btn--green', lv === 0);
    }

    const up = mapUpgrade(s);
    const off = pioneerDiscount(s);
    if (up.next) {
      const price = up.price;
      const save = up.next.cost - price;
      hint.innerHTML =
        `🪓 开荒折扣 <b>${Math.round(off * 100)}%</b> · 下一站「${up.next.name}」` +
        `需 <b>${fmtInt(price)}</b> 金${save > 0 ? `（已省 ${fmtInt(save)}）` : ''}`;
    } else {
      hint.innerHTML = '🌍 全境已开垦，开荒精灵可以专心伐木了。';
    }
    void fmt;
  };

  const hint = div('spec-hint');
  body.appendChild(hint);

  host.open({
    title: '🧚 专职精灵',
    sub: '开荒 · 捕鱼 · 采矿 · 狩猎，各守一处据点',
    body,
    update: refresh
  });
  refresh();

  if (focus) {
    const idx = SPECIALIST_LIST.findIndex((d) => d.id === focus);
    if (idx > 0) body.parentElement?.scrollTo({ top: idx * 74, behavior: 'smooth' });
  }
  void sim;
}
