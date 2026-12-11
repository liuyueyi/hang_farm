import { modsOf, autoSellRawSurplus } from './formulas';
import { SPECIALISTS, SPECIALIST_LEVEL_SPEED, PIONEER_DISCOUNT_PER_LEVEL } from '../data/specialists';
import { campZone, isBuiltOver, isOccupied, inZone, type MapLayout } from '../data/layout';
import { buildTerrain, walkable, type TerrainGrid } from './terrain';
import type { GameState, RawId, SimEvent, SpecialistId } from './types';

/* ============================================================
   专职精灵的采集逻辑
   纯逻辑，不依赖 Phaser：渲染层只读取他们的等级与据点位置。
   ============================================================ */

export type SpecialistEmit = (e: SimEvent) => void;

export interface Spot {
  gx: number;
  gy: number;
}

export function specialistLevel(state: GameState, id: SpecialistId): number {
  return state.specialists[id]?.level ?? 0;
}

export function isHired(state: GameState, id: SpecialistId): boolean {
  return specialistLevel(state, id) > 0;
}

/** 雇佣/升级到下一级的花费（level 为当前等级） */
export function specialistCost(id: SpecialistId, level: number): number {
  const def = SPECIALISTS[id];
  return Math.round(def.baseCost * Math.pow(def.costGrowth, level));
}

/** 单次采集的数量（含天赋与转生加成） */
export function specialistYield(state: GameState, id: SpecialistId): number {
  const def = SPECIALISTS[id];
  const lv = specialistLevel(state, id);
  if (lv <= 0) return 0;
  const amount = def.qty * (1 + (lv - 1) * 0.45) * modsOf(state).yield;
  return Math.max(1, Math.round(amount));
}

/** 每秒产出的原料件数（用于 UI 估算） */
export function specialistRate(state: GameState, id: SpecialistId): number {
  const def = SPECIALISTS[id];
  const lv = specialistLevel(state, id);
  if (lv <= 0) return 0;
  const speed = 1 + (lv - 1) * SPECIALIST_LEVEL_SPEED;
  return (def.qty * speed * modsOf(state).yield) / def.interval;
}

/** 开荒精灵带来的领地扩张折扣（0~0.25） */
export function pioneerDiscount(state: GameState): number {
  const lv = specialistLevel(state, 'pioneer');
  return Math.min(0.25, lv * PIONEER_DISCOUNT_PER_LEVEL);
}

/** 应用折扣后的扩张花费 */
export function discountedCost(state: GameState, cost: number): number {
  return Math.max(0, Math.round(cost * (1 - pioneerDiscount(state))));
}

/* ---------------- 据点位置 ---------------- */

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** 地形栅格按地图等级缓存，避免每帧重建 */
const terrainCache = new Map<number, TerrainGrid>();
export function terrainOf(layout: MapLayout): TerrainGrid {
  let t = terrainCache.get(layout.tier);
  if (!t) {
    t = buildTerrain(layout);
    terrainCache.set(layout.tier, t);
  }
  return t;
}

/**
 * 在锚点附近找一块「能站人」的格子：可通行、没有被道路/畜栏/建筑占用。
 * 找不到就退回锚点本身。
 */
function findStanding(
  layout: MapLayout,
  anchor: Spot,
  opts: {
    radius?: number;
    allowOccupied?: boolean;
    /** 忽略开荒营地占位（营地自己选址时用） */
    ignoreCamp?: boolean;
    filter?: (gx: number, gy: number) => boolean;
  } = {}
): Spot {
  const grid = terrainOf(layout);
  const radius = opts.radius ?? 5;
  const cx = Math.floor(anchor.gx);
  const cy = Math.floor(anchor.gy);
  let best: Spot = { gx: clamp(anchor.gx, 0.8, layout.gridW - 0.8), gy: clamp(anchor.gy, 0.8, layout.gridH - 0.8) };
  let bestD = Infinity;

  for (let gy = cy - radius; gy <= cy + radius; gy++) {
    for (let gx = cx - radius; gx <= cx + radius; gx++) {
      if (gx < 0 || gy < 0 || gx >= layout.gridW || gy >= layout.gridH) continue;
      if (!walkable(grid, gx, gy)) continue;
      const blocked = opts.ignoreCamp ? isBuiltOver(layout, gx, gy) : isOccupied(layout, gx, gy);
      if (!opts.allowOccupied && blocked) continue;
      if (opts.filter && !opts.filter(gx, gy)) continue;
      const d = Math.hypot(gx + 0.5 - anchor.gx, gy + 0.5 - anchor.gy);
      if (d < bestD) {
        bestD = d;
        best = { gx: gx + 0.5, gy: gy + 0.5 };
      }
    }
  }
  return best;
}


/** 点到矩形的距离 */
function zoneDistance(z: { gx: number; gy: number; w: number; h: number }, x: number, y: number): number {
  const dx = Math.max(z.gx - x, 0, x - (z.gx + z.w));
  const dy = Math.max(z.gy - y, 0, y - (z.gy + z.h));
  return Math.hypot(dx, dy);
}

/**
 * 在主题区域里挑一块最空旷的落脚点：
 * 离畜栏/建筑越远越好，同时别偏离区域中心太远。
 */
function forestOpenSpot(
  layout: MapLayout,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): Spot | null {
  const grid = terrainOf(layout);
  const zones = Object.values(layout.pens).filter(Boolean) as Array<{ gx: number; gy: number; w: number; h: number }>;
  let best: Spot | null = null;
  let bestScore = -Infinity;

  for (let gy = 1; gy < layout.gridH - 1; gy++) {
    for (let gx = 1; gx < layout.gridW - 1; gx++) {
      const d = ((gx + 0.5 - cx) / rx) ** 2 + ((gy + 0.5 - cy) / ry) ** 2;
      if (d > 0.82) continue;
      if (!walkable(grid, gx, gy) || isBuiltOver(layout, gx, gy)) continue;
      let open = 8;
      for (const z of zones) open = Math.min(open, zoneDistance(z, gx + 0.5, gy + 0.5));
      const centerPull = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
      const score = Math.min(open, 6) * 2 - centerPull * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = { gx: gx + 0.5, gy: gy + 0.5 };
      }
    }
  }
  return best;
}

/** 开荒营地（帐篷）的位置：在东南角的营地范围里挑一块干地 */
export function campSpot(layout: MapLayout): Spot {
  const z = campZone(layout);
  const corner = { gx: z.gx + z.w, gy: z.gy + z.h };
  const inside = findStanding(layout, corner, {
    radius: Math.ceil(Math.max(z.w, z.h)) + 1,
    ignoreCamp: true,
    filter: (gx, gy) => inZone(z, gx, gy)
  });
  // 角落被河湾淹了就往内陆退一点
  const grid = terrainOf(layout);
  if (walkable(grid, Math.floor(inside.gx), Math.floor(inside.gy))) return inside;
  return findStanding(layout, corner, { radius: 8, ignoreCamp: true });
}

/** 每位精灵常驻的网格坐标（由当前地图的地形决定） */
export function specialistSpot(layout: MapLayout, id: SpecialistId): Spot {
  const { gridW, gridH } = layout;

  switch (id) {
    case 'pioneer': {
      // 站在帐篷旁边，面朝未开垦的荒野
      const camp = campSpot(layout);
      return findStanding(layout, { gx: camp.gx + 0.9, gy: camp.gy - 0.5 }, { allowOccupied: true, radius: 2 });
    }
    case 'hunter': {
      const forest = [...(layout.terrain.regions ?? [])]
        .filter((r) => r.kind === 'forest')
        .sort((a, b) => b.rx * b.ry - a.rx * a.ry)[0];
      if (forest) {
        // 森林中心常常压着畜栏，改挑「离畜栏最远」的那片林间空地
        const spot = forestOpenSpot(layout, forest.gx, forest.gy, forest.rx, forest.ry);
        if (spot) return spot;
        const inside = (gx: number, gy: number): boolean =>
          ((gx + 0.5 - forest.gx) / forest.rx) ** 2 + ((gy + 0.5 - forest.gy) / forest.ry) ** 2 <= 0.8;
        return findStanding(layout, { gx: forest.gx, gy: forest.gy }, { radius: 7, filter: inside });
      }
      return findStanding(layout, { gx: gridW * 0.62, gy: gridH * 0.35 });
    }
    case 'fisher': {
      const lake = [...layout.terrain.lakes].sort((a, b) => b.rx * b.ry - a.rx * a.ry)[0];
      if (lake) {
        return findStanding(layout, { gx: lake.gx, gy: lake.gy - lake.ry - 0.8 }, { radius: 5 });
      }
      return findStanding(layout, { gx: gridW * 0.3, gy: gridH - 2 });
    }
    case 'miner': {
      const hill = [...layout.terrain.hills].sort((a, b) => b.r - a.r)[0];
      if (hill) {
        return findStanding(layout, { gx: hill.gx + hill.r + 0.7, gy: hill.gy + 0.5 }, { radius: 4 });
      }
      return findStanding(layout, { gx: 2, gy: 2 });
    }
  }
}

/* ---------------- 每帧推进 ---------------- */

/**
 * 推进所有已雇佣精灵的采集计时。
 * 与 Simulation.step 共用 dt，离线结算时同样会快进。
 */
export function stepSpecialists(state: GameState, dt: number, emit?: SpecialistEmit, spotOf?: (id: SpecialistId) => Spot): void {
  const ids = Object.keys(SPECIALISTS) as SpecialistId[];
  for (const id of ids) {
    const def = SPECIALISTS[id];
    const rec = state.specialists[id];
    if (!rec || rec.level <= 0) continue;

    const speed = 1 + (rec.level - 1) * SPECIALIST_LEVEL_SPEED;
    rec.progress += (dt * speed) / def.interval;
    if (rec.progress < 1) continue;

    const cycles = Math.floor(rec.progress);
    rec.progress -= cycles;

    const amount = specialistYield(state, id) * cycles;
    const extraEvery = def.extra?.every ?? 0;
    let extraQty = 0;
    if (def.extra && extraEvery > 0) {
      const before = Math.floor(rec.cycles / extraEvery);
      rec.cycles += cycles;
      extraQty = Math.floor(rec.cycles / extraEvery) - before;
    } else {
      rec.cycles += cycles;
    }

    addRaw(state, def.item, amount);
    if (def.extra && extraQty > 0) addRaw(state, def.extra.id, extraQty);

    const spot = spotOf?.(id) ?? { gx: 0, gy: 0 };
    emit?.({
      type: 'gather',
      gx: spot.gx,
      gy: spot.gy,
      text: `+${amount}${iconOf(def.item)}`,
      tone: 'good'
    });
    if (def.extra && extraQty > 0) {
      emit?.({ type: 'gather', gx: spot.gx, gy: spot.gy, text: `+${extraQty}${iconOf(def.extra.id)}`, tone: 'good' });
    }
  }
}

function addRaw(state: GameState, id: RawId, n: number): void {
  state.inventory[id] = Math.min(999999, (state.inventory[id] ?? 0) + n);
  state.stats.collected += n;
  autoSellRawSurplus(state, id, modsOf(state).yield);
}

/** 采集飘字用的图标（避免这里反向依赖 UI 数据表） */
const ICON: Partial<Record<RawId, string>> = {
  wood: '🪵',
  fish: '🐟',
  meat: '🍖',
  pelt: '🧶',
  ore: '🪨'
};

function iconOf(id: RawId): string {
  return ICON[id] ?? '📦';
}
