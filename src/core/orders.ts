import { big } from './bignum';
import { ANIMALS, RAW_PRICE } from '../data/animals';
import { BUILDINGS, GOODS } from '../data/buildings';
import { CROPS } from '../data/crops';
import { SPECIALISTS } from '../data/specialists';
import { ORDER_TPLS, orderGold, orderQty, type OrderTpl } from '../data/orders';
import { earnedAtLeast, haveOf } from './formulas';
import type { GameState, GoodId, ItemId, OrderState, RawId } from './types';

/** 从数据表派生，新增内容无需改动这里 */
const RAW_IDS = Object.keys(RAW_PRICE) as RawId[];
const GOOD_IDS = Object.keys(GOODS) as GoodId[];

/** 物品是否已解锁（用于订单池筛选） */
export function itemUnlocked(state: GameState, id: ItemId): boolean {
  if (id in CROPS) return earnedAtLeast(state, CROPS[id as keyof typeof CROPS].unlockEarned);
  for (const a of Object.values(ANIMALS)) {
    if (a.item === id) return earnedAtLeast(state, a.unlockEarned);
  }
  for (const b of Object.values(BUILDINGS)) {
    if (b.output === id) return earnedAtLeast(state, b.unlockEarned);
  }
  for (const s of Object.values(SPECIALISTS)) {
    if (s.item === id || s.extra?.id === id) return earnedAtLeast(state, s.unlockEarned);
  }
  return false;
}

/** 本轮是否真的能产出该物品（用于订单池筛选） */
function producibleNow(state: GameState, id: ItemId): boolean {
  if (id in CROPS) return state.plots.length > 0;
  for (const a of Object.values(ANIMALS)) {
    if (a.item === id) return state.animals.some((x) => x.type === a.id);
  }
  for (const b of Object.values(BUILDINGS)) {
    if (b.output === id) return state.buildings.some((x) => x.id === b.id);
  }
  for (const s of Object.values(SPECIALISTS)) {
    if (s.item === id || s.extra?.id === id) return (state.specialists[s.id]?.level ?? 0) > 0;
  }
  return false;
}

function pickTemplate(state: GameState): OrderTpl {
  const base = ORDER_TPLS.filter((t) => t.minPrestige <= state.prestige && itemUnlocked(state, t.item));
  const producible = base.filter((t) => producibleNow(state, t.item));
  const usable = producible.length >= 3 ? producible : base.length ? base : [ORDER_TPLS[0]];
  const total = usable.reduce((s, t) => s + t.weight, 0);
  let roll = Math.random() * total;
  for (const t of usable) {
    roll -= t.weight;
    if (roll <= 0) return t;
  }
  return usable[usable.length - 1];
}

export function makeOrder(state: GameState): OrderState {
  const tpl = pickTemplate(state);
  return {
    uid: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    tplId: tpl.id,
    need: { id: tpl.item, qty: orderQty(tpl, state.prestige) },
    gold: big(orderGold(tpl, state.prestige)),
    stars: tpl.stars
  };
}

export function ensureOrders(state: GameState, count = 3): void {
  const seen = new Set<string>();
  const kept: OrderState[] = [];
  for (const o of state.orders) {
    // 同一模板、同一物品都视为重复，避免订单板出现两张一样的单子
    const key = `${o.tplId}|${o.need.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(o);
  }
  state.orders = kept;

  let guard = 0;
  while (state.orders.length < count && guard < 60) {
    guard += 1;
    const next = makeOrder(state);
    const key = `${next.tplId}|${next.need.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    state.orders.push(next);
  }
  // 兜底：模板池不够时允许重复，保证订单板始终有内容
  while (state.orders.length < count) state.orders.push(makeOrder(state));
}

export function orderReady(state: GameState, order: OrderState): boolean {
  return haveOf(state, order.need.id) >= order.need.qty;
}

export function emptyInventory(): Record<RawId, number> {
  const inv = {} as Record<RawId, number>;
  for (const id of RAW_IDS) inv[id] = 0;
  return inv;
}

export function emptyGoods(): Record<GoodId, number> {
  const g = {} as Record<GoodId, number>;
  for (const id of GOOD_IDS) g[id] = 0;
  return g;
}

export function defaultAutoSell(): Record<GoodId, boolean> {
  const a = {} as Record<GoodId, boolean>;
  for (const id of GOOD_IDS) a[id] = true;
  return a;
}
