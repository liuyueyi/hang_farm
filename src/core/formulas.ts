import { add, big, floorBig, gte, pow, scale, toNumber, type Big } from './bignum';
import type { BuildingDef } from '../data/buildings';
import { BUILDINGS, GOODS } from '../data/buildings';
import { RAW_PRICE } from '../data/animals';
import { WEATHERS } from '../data/weather';
import { PERKS, perkCost } from '../data/perks';
import type { AnimalId, BuildingId, GameState, GoodId, ItemId, RawId, WeatherId } from './types';

export interface Mods {
  /** 工具带来的基础加速 */
  speed: number;
  /** 工人实际移动/劳作速度 */
  worker: number;
  /** 作物/牲畜生长速度 */
  grow: number;
  /** 产出价值倍率 */
  yield: number;
  /** 售价倍率 */
  sell: number;
  /** 加工速度 */
  craft: number;
}

export function weatherOf(state: GameState) {
  return WEATHERS[state.weather.id] ?? WEATHERS.sunny;
}

export function modsOf(state: GameState): Mods {
  const w = weatherOf(state);
  const speed = 1 + (state.toolLevel - 1) * 0.25;
  return {
    speed,
    worker: speed * (1 + state.perks.haste * 0.2) * w.worker,
    grow: (1 + state.perks.fertile * 0.1) * w.grow,
    yield: (1 + state.perks.yield * 0.15) * (1 + state.prestige * 0.03),
    sell: (1 + state.perks.trade * 0.1) * w.sell,
    craft: (1 + (state.toolLevel - 1) * 0.15) * (1 + state.perks.craft * 0.12) * w.craft
  };
}

/* ---------------- 解锁 ---------------- */

export function earnedAtLeast(state: GameState, threshold: number): boolean {
  return gte(state.stats.earned, big(threshold));
}

/* ---------------- 价格 ---------------- */

export function plotCost(state: GameState): number {
  return Math.round(60 * Math.pow(1.85, Math.max(0, state.plots.length - 2)));
}

export function animalCost(def: { baseCost: number; costGrowth: number }, owned: number): number {
  return Math.round(def.baseCost * Math.pow(def.costGrowth, owned));
}

export function buildingCost(def: BuildingDef, level: number): number {
  return Math.round(def.baseCost * Math.pow(def.costGrowth, level));
}

export function toolCost(state: GameState): number {
  return Math.round(120 * Math.pow(1.9, state.toolLevel - 1));
}

export function workerCost(state: GameState): number {
  return Math.round(150 * Math.pow(1.75, state.workers.length - 1));
}

/* ---------------- 收益 ---------------- */

export function sellValue(state: GameState, id: ItemId): number {
  const base = id in RAW_PRICE ? RAW_PRICE[id as RawId] : GOODS[id as GoodId].price;
  return Math.max(1, Math.round(base * modsOf(state).sell));
}

export function sellBig(state: GameState, id: ItemId, qty: number): Big {
  return scale(big(sellValue(state, id)), qty * modsOf(state).yield);
}

/* ---------------- 转生 ---------------- */

export function starsForGold(gold: Big): number {
  const v = toNumber(pow(scale(gold, 1 / 5000), 0.5));
  if (!Number.isFinite(v)) return 0;
  return Math.floor(v);
}

export function pendingStars(state: GameState): number {
  return Math.max(0, starsForGold(state.gold) - state.starsClaimed);
}

export function nextStarGold(state: GameState): Big {
  const target = state.starsClaimed + 1;
  return big(5000 * target * target);
}

export function offlineCapHours(state: GameState): number {
  return Math.min(24, 8 + state.perks.offline * 2);
}

export function startGold(state: GameState): number {
  return 60 + state.perks.capital * 500;
}

export function perkUpgradeCost(state: GameState, id: keyof typeof PERKS): number {
  return perkCost(id, state.perks[id] ?? 0);
}

/* ---------------- 加工 ---------------- */

export function craftSpeed(state: GameState, level: number): number {
  return modsOf(state).craft * (1 + (level - 1) * 0.22);
}

/** 单座工坊的理论每秒产出金币（用于 UI 估算） */
export function buildingRate(state: GameState, id: BuildingId): number {
  const b = state.buildings.find((x) => x.id === id);
  if (!b) return 0;
  const def = BUILDINGS[id];
  const cycles = craftSpeed(state, b.level) / def.craftTime;
  return cycles * GOODS[def.output].price * modsOf(state).yield * modsOf(state).sell;
}

/* ---------------- 天气 ---------------- */

export function weatherTint(id: WeatherId): { color: number; alpha: number } {
  const w = WEATHERS[id];
  return { color: w.tint, alpha: w.tintAlpha };
}

/* ---------------- 物品读写（原料与成品分流） ---------------- */

/** 该物品是否属于原料（存 inventory），否则属于成品（存 goods） */
export function isRaw(id: ItemId): id is RawId {
  return id in RAW_PRICE;
}

export function haveItem(state: GameState, id: ItemId): number {
  return isRaw(id) ? (state.inventory[id] ?? 0) : (state.goods[id as GoodId] ?? 0);
}

export function addItem(state: GameState, id: ItemId, n: number): void {
  if (isRaw(id)) state.inventory[id] = Math.min(999999, (state.inventory[id] ?? 0) + n);
  else state.goods[id as GoodId] = Math.min(999999, (state.goods[id as GoodId] ?? 0) + n);
}

export function takeItem(state: GameState, id: ItemId, n: number): number {
  const have = haveItem(state, id);
  const take = Math.max(0, Math.min(n, have));
  if (take <= 0) return 0;
  if (isRaw(id)) state.inventory[id] = have - take;
  else state.goods[id as GoodId] = have - take;
  return take;
}

/* ---------------- 订单 ---------------- */

export function haveOf(state: GameState, id: ItemId): number {
  return haveItem(state, id);
}

/* ---------------- 原料盈余自动出售 ---------------- */

/** 是否有工坊会把该原料加工掉 */
export function rawConsumedByBuilding(state: GameState, item: RawId): boolean {
  return state.buildings.some((b) => BUILDINGS[b.id].inputs.some((i) => i.id === item));
}

function orderReserve(state: GameState, item: RawId): number {
  return state.orders.filter((o) => o.need.id === item).reduce((s, o) => s + o.need.qty, 0);
}

/** 没有工坊消耗的多余原料批量卖掉，保证挂机也有现金流（订单所需会保留） */
export function autoSellRawSurplus(state: GameState, item: RawId, yieldMult: number): void {
  if (!state.settings.autoSellRaw) return;
  if (rawConsumedByBuilding(state, item)) return;
  const surplus = state.inventory[item] - orderReserve(state, item);
  if (surplus < 5) return;
  state.inventory[item] -= surplus;
  const gain = scale(big(sellValue(state, item)), surplus * yieldMult);
  state.gold = add(state.gold, gain);
  state.stats.earned = add(state.stats.earned, gain);
}

export function animalOwned(state: GameState, type: AnimalId): number {
  return state.animals.filter((a) => a.type === type).length;
}

/** 资源是否已达上限（避免 UI 无限堆叠） */
export function inventoryCap(state: GameState): number {
  return 500 + state.plots.length * 100;
}

export function fmtStars(n: number): string {
  return n > 0 ? `+${n}⭐` : '0⭐';
}

export function plotReady(progress: number): boolean {
  return progress >= 1;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function floorGold(g: Big): Big {
  return floorBig(g);
}
