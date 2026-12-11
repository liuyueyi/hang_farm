import { fmt, fmtInt } from '../../core/bignum';
import { haveOf, sellValue } from '../../core/formulas';
import { sellAll, sellItem, toggleAutoSell } from '../../core/actions';
import { toast } from '../../core/bus';
import { RAW_META } from '../../data/animals';
import { GOOD_LIST, GOODS, BUILDINGS } from '../../data/buildings';
import { button, div, switchEl } from '../dom';
import type { ModalHost } from '../Modal';
import type { GameState, GoodId, ItemId, RawId } from '../../core/types';
import type { Simulation } from '../../core/simulation';

interface Row {
  id: ItemId;
  node: HTMLElement;
  count: HTMLElement;
  price: HTMLElement;
  sw: HTMLElement | null;
}

/** 市场：原料/成品出售 + 自动出售开关 */
export function openMarketPanel(host: ModalHost, state: GameState, sim: Simulation): void {
  const body = div('');

  const goldRow = div('market-row');
  const goldLabel = div('m-name', '当前金币');
  const goldValue = div('m-price', '0');
  goldRow.append(goldLabel, goldValue);

  const settingRow = div('market-row');
  const settingLabel = div('m-name', '自动出售多余原料');
  settingLabel.title = '没有对应工坊消耗的原料会自动卖掉，订单所需的数量会保留';
  const rawSwitch = switchEl(state.settings.autoSellRaw, () => {
    state.settings.autoSellRaw = !state.settings.autoSellRaw;
    rawSwitch.classList.toggle('on', state.settings.autoSellRaw);
    toast(`自动出售原料已${state.settings.autoSellRaw ? '开启' : '关闭'}`, 'plain');
  });
  settingRow.append(settingLabel, rawSwitch);

  const rawTitle = div('panel-title', '🌾 原料');
  rawTitle.style.marginTop = '8px';
  const rawWrap = div('');
  const goodTitle = div('panel-title', '🍞 加工品（可开启自动出售）');
  goodTitle.style.marginTop = '10px';
  const goodWrap = div('');

  const colHead = div('market-row');
  colHead.style.cssText = 'font-size:10px;color:var(--ink-soft);font-weight:800;letter-spacing:.06em;';
  colHead.innerHTML =
    '<span class="m-name">物品</span><span class="m-price" style="min-width:52px">数量</span>' +
    '<span class="m-price" style="min-width:58px">单价</span><span style="width:38px"></span>' +
    '<span style="width:96px;text-align:right">操作</span>';

  body.append(goldRow, settingRow, rawTitle, rawWrap, goodTitle, colHead, goodWrap);

  const rows: Row[] = [];

  const update = () => {
    goldValue.textContent = fmt(state.gold);
    rawSwitch.classList.toggle('on', state.settings.autoSellRaw);
    for (const row of rows) {
      const count = haveOf(state, row.id);
      const isGood = !(row.id in RAW_META);
      const visible = count > 0 || (isGood && state.buildings.some((b) => BUILDINGS[b.id].output === row.id));
      row.node.style.display = visible ? 'flex' : 'none';
      row.count.textContent = `×${fmtInt(count)}`;
      row.price.textContent = `${fmtInt(Math.round(sellValue(state, row.id)))} 金`;
      if (row.sw) row.sw.classList.toggle('on', state.autoSell[row.id as GoodId]);
    }
    const anyRaw = (Object.keys(RAW_META) as RawId[]).some((id) => state.inventory[id] > 0);
    const anyGood = GOOD_LIST.some((g) => state.goods[g.id] > 0);
    sellAllBtn.disabled = !anyRaw && !anyGood;
  };

  const makeRow = (id: ItemId, isGood: boolean): Row => {
    const meta = isGood ? GOODS[id as GoodId] : RAW_META[id as RawId];
    const row = div('market-row');
    const name = div('m-name', `${meta.icon} ${meta.name}`);
    const count = div('m-price', '0');
    count.style.color = 'var(--ink-soft)';
    const price = div('m-price', '0');

    let sw: HTMLElement | null = null;
    if (isGood) {
      sw = switchEl(state.autoSell[id as GoodId], () => {
        const res = toggleAutoSell(state, id as GoodId);
        if (res.msg) toast(res.msg, 'plain');
        sw!.classList.toggle('on', state.autoSell[id as GoodId]);
      });
    }

    const sell1 = button('卖1', 'btn btn--sm', () => {
      const res = sellItem(state, id, 1);
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad');
      update();
    });
    const sellAllOne = button('全卖', 'btn btn--sm btn--blue', () => {
      const res = sellItem(state, id, 'all');
      if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad');
      update();
    });

    row.append(name, count, price);
    if (sw) row.appendChild(sw);
    row.append(sell1, sellAllOne);
    (isGood ? goodWrap : rawWrap).appendChild(row);
    return { id, node: row, count, price, sw };
  };

  for (const id of Object.keys(RAW_META) as RawId[]) rows.push(makeRow(id, false));
  for (const id of Object.keys(GOODS) as GoodId[]) rows.push(makeRow(id, true));

  const sellAllBtn = button('一键出售全部', 'btn btn--green', () => {
    const res = sellAll(state, true);
    if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad');
    update();
  });

  host.open({
    title: '🪙 集市',
    sub: '原料可直接出售，成品价格更高',
    body,
    width: 640,
    update,
    footer: sellAllBtn
  });
  void sim;
}
