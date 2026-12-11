import { add, big, fmt, gte, scale } from './bignum';
import { ANIMALS, RAW_META } from '../data/animals';
import { BUILDINGS, GOODS } from '../data/buildings';
import { CROPS } from '../data/crops';
import { PERKS } from '../data/perks';
import { getLayout, MAX_TIER, MAP_TIERS, layoutOf } from '../data/layout';
import { SPECIALISTS } from '../data/specialists';
import { discountedCost, pioneerDiscount, specialistCost } from './gathering';
import {
  animalCost,
  animalOwned,
  addItem,
  buildingCost,
  earnedAtLeast,
  haveItem,
  isRaw,
  modsOf,
  perkUpgradeCost,
  plotCost,
  sellValue,
  takeItem,
  toolCost,
  workerCost
} from './formulas';
import { makeOrder, orderReady } from './orders';
import { applyPrestige } from './state';
import type { AnimalId, BuildingId, CropId, GameState, GoodId, ItemId, PerkId, SpecialistId } from './types';

export interface ActionResult {
  ok: boolean;
  msg?: string;
  tone?: 'good' | 'bad';
}

const ok = (msg?: string): ActionResult => ({ ok: true, msg, tone: 'good' });
const fail = (msg: string): ActionResult => ({ ok: false, msg, tone: 'bad' });

/** 畜栏每级扩建增加的容量 */
export const PEN_BONUS = 4;
export const PEN_MAX_LEVEL = 3;

/* ---------------- 农田 ---------------- */

export function expandPlot(state: GameState): ActionResult {
  const layout = layoutOf(state);
  if (state.plots.length >= layout.plots.length) {
    return fail(
      layout.tier >= MAX_TIER ? '农田已扩建到上限' : `这块地已开垦完，扩建地图可以再来 ${getLayout(layout.tier + 1).plots.length} 块`
    );
  }
  const cost = plotCost(state);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));
  const id = state.plots.length;
  state.plots.push({ id, crop: null, stage: 0, progress: 0 });
  return ok(`开垦新农田（第 ${state.plots.length} 块）`);
}

export function setCrop(state: GameState, crop: CropId): ActionResult {
  const def = CROPS[crop];
  if (!earnedAtLeast(state, def.unlockEarned)) return fail(`${def.name}尚未解锁`);
  state.selectedCrop = crop;
  return ok(`当前作物：${def.name}`);
}

export function plantPlot(state: GameState, plotId: number, crop: CropId): ActionResult {
  const p = state.plots[plotId];
  if (!p) return fail('地块不存在');
  if (p.crop) return fail('这块地已经种上了');
  const def = CROPS[crop];
  if (!earnedAtLeast(state, def.unlockEarned)) return fail(`${def.name}尚未解锁`);
  p.crop = crop;
  p.stage = 1;
  p.progress = 0.02;
  return ok(`播种 ${def.name}`);
}

export function harvestPlot(state: GameState, plotId: number): ActionResult {
  const p = state.plots[plotId];
  if (!p || !p.crop) return fail('空地');
  if (p.stage < 3) return fail('还没成熟');
  const def = CROPS[p.crop];
  const amount = Math.max(1, Math.round(def.yield * modsOf(state).yield));
  state.inventory[p.crop] = Math.min(999999, state.inventory[p.crop] + amount);
  state.stats.harvested += amount;
  state.stats.clicks += 1;
  const sel = earnedAtLeast(state, CROPS[state.selectedCrop].unlockEarned) ? state.selectedCrop : 'wheat';
  p.crop = sel;
  p.stage = 1;
  p.progress = 0.02;
  return ok(`收获 +${amount} ${def.icon}${def.name}`);
}

/* ---------------- 畜牧 ---------------- */

/** 该畜栏当前的容量上限（基础 + 扩建） */
export function penCapacity(state: GameState, type: AnimalId): number {
  return ANIMALS[type].max + (state.penLevel[type] ?? 0) * PEN_BONUS;
}

export function penUpgradeCost(state: GameState, type: AnimalId): number {
  const lv = state.penLevel[type] ?? 0;
  return Math.round(600 * Math.pow(2.4, lv));
}

export function buyAnimal(state: GameState, type: AnimalId): ActionResult {
  const def = ANIMALS[type];
  if (!earnedAtLeast(state, def.unlockEarned)) return fail(`${def.name}尚未解锁`);
  const layout = layoutOf(state);
  const area = layout.pens[type];
  if (!area) return fail(`${def.name}需要更大的牧场，先扩建地图`);

  const owned = animalOwned(state, type);
  const cap = penCapacity(state, type);
  if (owned >= cap) {
    const lv = state.penLevel[type] ?? 0;
    return fail(lv >= PEN_MAX_LEVEL ? `${def.name}已达上限` : `${def.name}已住满，去「领地」扩建畜栏`);
  }
  const cost = animalCost(def, owned);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));
  state.animals.push({
    id: state.animals.length,
    type,
    gx: area.gx + area.w / 2 + (Math.random() - 0.5) * 0.6,
    gy: area.gy + area.h / 2 + (Math.random() - 0.5) * 0.6,
    timer: 0,
    dirX: 0,
    dirY: 0,
    moveTimer: 1
  });
  return ok(`买入 ${def.name}（${def.icon}）`);
}

export function expandPen(state: GameState, type: AnimalId): ActionResult {
  const def = ANIMALS[type];
  const lv = state.penLevel[type] ?? 0;
  if (lv >= PEN_MAX_LEVEL) return fail(`${def.name}畜栏已是最大规模`);
  const layout = layoutOf(state);
  if (!layout.pens[type]) return fail(`${def.name}需要更大的牧场，先扩建地图`);
  const cost = penUpgradeCost(state, type);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));
  state.penLevel[type] = lv + 1;
  return ok(`${def.name}畜栏扩建至 Lv.${lv + 1}，容量 ${penCapacity(state, type)}`);
}

/* ---------------- 工坊 ---------------- */

export function buildOrUpgrade(state: GameState, id: BuildingId): ActionResult {
  const def = BUILDINGS[id];
  if (!earnedAtLeast(state, def.unlockEarned)) return fail(`${def.name}尚未解锁`);
  const layout = layoutOf(state);
  if (!layout.buildingSlots[id]) return fail(`${def.name}需要更大的牧场，先扩建地图`);
  const existing = state.buildings.find((b) => b.id === id);
  const level = existing?.level ?? 0;
  if (existing && level >= def.maxLevel) return fail(`${def.name}已满级`);
  const cost = buildingCost(def, level);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));

  if (!existing) {
    const buffers: Partial<Record<ItemId, number>> = {};
    for (const inp of def.inputs) buffers[inp.id] = 0;
    state.buildings.push({
      id,
      level: 1,
      buffers,
      progress: 0,
      lastOutputAt: 0
    });
    return ok(`建造 ${def.name}！`);
  }
  existing.level += 1;
  return ok(`${def.name} 升级至 Lv.${existing.level}`);
}

/* ---------------- 地图扩张 ---------------- */

export function expandMap(state: GameState): ActionResult {
  const cur = layoutOf(state);
  if (cur.tier >= MAX_TIER) return fail('牧场已是最大规模');
  const next = getLayout(cur.tier + 1);
  if (!earnedAtLeast(state, next.unlockEarned)) {
    return fail(`累计收入需达到 ${fmt(big(next.unlockEarned))} 才能扩张`);
  }
  const price = discountedCost(state, next.cost);
  if (!gte(state.gold, big(price))) return fail(`金币不足，需要 ${price}`);
  state.gold = add(state.gold, big(-price));
  state.mapTier = next.tier;
  const off = pioneerDiscount(state);
  return ok(`牧场扩张为「${next.name}」！${off > 0 ? `（开荒精灵省下 ${Math.round(off * 100)}%）` : ''}`);
}

/* ---------------- 专职精灵 ---------------- */

export function hireSpecialist(state: GameState, id: SpecialistId): ActionResult {
  const def = SPECIALISTS[id];
  const rec = state.specialists[id];
  if (!rec) return fail('精灵数据缺失');
  if (rec.level >= def.maxLevel) return fail(`${def.name}已是最高等级`);
  if (layoutOf(state).tier < def.needTier) {
    return fail(`${def.name}需要先扩张到「${getLayout(def.needTier).name}」`);
  }
  if (!earnedAtLeast(state, def.unlockEarned)) {
    return fail(`累计收入需达到 ${fmt(big(def.unlockEarned))} 才能招募${def.name}`);
  }
  const cost = specialistCost(id, rec.level);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${fmt(big(cost))}`);
  state.gold = add(state.gold, big(-cost));
  rec.level += 1;
  rec.progress = 0;
  return ok(rec.level === 1 ? `${def.name}加入牧场！` : `${def.name}升至 Lv.${rec.level}`);
}

export function upgradeSpecialist(state: GameState, id: SpecialistId): ActionResult {
  return hireSpecialist(state, id);
}

/* ---------------- 工具 / 工人 ---------------- */

export function upgradeTool(state: GameState): ActionResult {
  const cost = toolCost(state);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));
  state.toolLevel += 1;
  return ok(`工具升级至 Lv.${state.toolLevel}`);
}

export function hireWorker(state: GameState): ActionResult {
  if (state.workers.length >= 8) return fail('精灵数量已达上限');
  const cost = workerCost(state);
  if (!gte(state.gold, big(cost))) return fail(`金币不足，需要 ${cost}`);
  state.gold = add(state.gold, big(-cost));
  const spawn = layoutOf(state).workerSpawn;
  state.workers.push({
    id: state.workers.length,
    gx: spawn.gx,
    gy: spawn.gy,
    phase: 'idle',
    targetId: -1,
    timer: 0,
    carry: null
  });
  return ok(`雇佣精灵（第 ${state.workers.length} 只）`);
}

/* ---------------- 交易 ---------------- */

export function sellItem(state: GameState, id: ItemId, qty: number | 'all'): ActionResult {
  const have = haveItem(state, id);
  const amount = qty === 'all' ? have : Math.min(qty, have);
  if (amount <= 0) return fail('没有可出售的数量');
  const unit = sellValue(state, id);
  const total = scale(big(unit), amount * modsOf(state).yield);
  takeItem(state, id, amount);
  state.gold = add(state.gold, total);
  state.stats.earned = add(state.stats.earned, total);
  const name = isRaw(id) ? RAW_META[id].name : GOODS[id as GoodId].name;
  return ok(`出售 ${name} ×${amount}，+${Math.round(unit * amount * modsOf(state).yield)} 金币`);
}

export function sellAll(state: GameState, includeGoods = true): ActionResult {
  let gained = 0;
  for (const k of Object.keys(state.inventory)) {
    if (state.inventory[k as keyof typeof state.inventory] > 0) {
      const r = sellItem(state, k as ItemId, 'all');
      if (r.ok) gained += 1;
    }
  }
  if (includeGoods) {
    for (const k of Object.keys(state.goods) as GoodId[]) {
      if (state.goods[k] > 0) {
        const r = sellItem(state, k, 'all');
        if (r.ok) gained += 1;
      }
    }
  }
  return gained > 0 ? ok('已清空仓库存货') : fail('仓库是空的');
}

export function toggleAutoSell(state: GameState, id: GoodId): ActionResult {
  state.autoSell[id] = !state.autoSell[id];
  return ok(`${GOODS[id].name} 自动出售已${state.autoSell[id] ? '开启' : '关闭'}`);
}

/* ---------------- 订单 ---------------- */

export function claimOrder(state: GameState, uid: string): ActionResult {
  const idx = state.orders.findIndex((o) => o.uid === uid);
  if (idx === -1) return fail('订单不存在');
  const order = state.orders[idx];
  if (!orderReady(state, order)) return fail('物资还不够');
  takeItem(state, order.need.id, order.need.qty);
  const reward = scale(order.gold, modsOf(state).sell);
  state.gold = add(state.gold, reward);
  state.stats.earned = add(state.stats.earned, reward);
  state.stars += order.stars;
  state.stats.orders += 1;
  state.orders[idx] = makeOrder(state);
  return ok(`订单完成！+${fmt(reward)} 金币${order.stars ? ` +${order.stars}⭐` : ''}`);
}

/* ---------------- 转生 / 天赋 ---------------- */

export function doPrestige(state: GameState): ActionResult {
  const gain = applyPrestige(state);
  if (gain <= 0) return fail('金币还不够举办庆典');
  return ok(`丰收庆典完成！获得 ${gain} ⭐`);
}

export function buyPerk(state: GameState, id: PerkId): ActionResult {
  const def = PERKS[id];
  const lv = state.perks[id];
  if (lv >= def.max) return fail('已满级');
  const cost = perkUpgradeCost(state, id);
  if (state.stars < cost) return fail(`星光不足，需要 ${cost}⭐`);
  state.stars -= cost;
  state.perks[id] = lv + 1;
  return ok(`${def.name} 提升至 Lv.${lv + 1}`);
}

/* ---------------- 派生：按钮可用性 ---------------- */

export function canExpandPlot(state: GameState): boolean {
  return state.plots.length < layoutOf(state).plots.length && gte(state.gold, big(plotCost(state)));
}

export function buildingSlotsUsed(state: GameState): number {
  return state.buildings.length;
}

export function mapUpgrade(state: GameState): {
  next: (typeof MAP_TIERS)[number] | null;
  ready: boolean;
  /** 应用开荒折扣后的实际花费 */
  price: number;
} {
  const cur = layoutOf(state);
  if (cur.tier >= MAX_TIER) return { next: null, ready: false, price: 0 };
  const next = getLayout(cur.tier + 1);
  const price = discountedCost(state, next.cost);
  return { next, ready: earnedAtLeast(state, next.unlockEarned) && gte(state.gold, big(price)), price };
}
