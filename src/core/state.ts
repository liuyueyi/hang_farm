import { big, toBig } from './bignum';
import { ANIMALS } from '../data/animals';
import { BUILDINGS } from '../data/buildings';
import { CROPS } from '../data/crops';
import { PERKS } from '../data/perks';
import { getLayout } from '../data/layout';
import { SPECIALISTS } from '../data/specialists';
import { WEATHERS } from '../data/weather';
import { defaultAutoSell, emptyGoods, emptyInventory, ensureOrders } from './orders';
import { pendingStars, startGold } from './formulas';
import type {
  AnimalId,
  AnimalState,
  BuildingId,
  BuildingState,
  CropId,
  GameState,
  GoodId,
  OrderState,
  PerkId,
  PlotState,
  ItemId,
  RawId,
  SpecialistId,
  SpecialistState,
  WeatherId,
  WorkerState
} from './types';

export const SAVE_VERSION = 1;

function spawnAnimal(type: AnimalId, id: number, tier = 0): AnimalState {
  const z = getLayout(tier).pens[type] ?? { gx: 7, gy: 3, w: 3, h: 2 };
  const pad = 0.6;
  return {
    id,
    type,
    gx: z.gx + pad + Math.random() * (z.w - pad * 2),
    gy: z.gy + pad + Math.random() * (z.h - pad * 2),
    timer: Math.random() * 4,
    dirX: 0,
    dirY: 0,
    moveTimer: 1 + Math.random() * 2
  };
}

function makePlot(id: number, crop: CropId | null, stage: PlotState['stage'], progress: number): PlotState {
  return { id, crop, stage, progress };
}

export function createInitialState(): GameState {
  const state: GameState = {
    version: SAVE_VERSION,
    createdAt: Date.now(),
    lastSeen: Date.now(),
    playTime: 0,

    gold: big(60),
    stars: 0,
    prestige: 0,
    starsClaimed: 0,

    weather: { id: 'sunny', remaining: WEATHERS.sunny.duration },
    selectedCrop: 'wheat',
    toolLevel: 1,

    mapTier: 0,
    penLevel: { chicken: 0, sheep: 0, cow: 0, bee: 0, duck: 0, pig: 0, turkey: 0 },

    plots: [makePlot(0, 'wheat', 1, 0.35), makePlot(1, null, 0, 0)],
    animals: [spawnAnimal('chicken', 0, 0)],
    buildings: [{ id: 'bakery', level: 1, buffers: { wheat: 0 }, progress: 0, lastOutputAt: 0 }],
    workers: [
      { id: 0, gx: 6.2, gy: 2.4, phase: 'idle', targetId: -1, timer: 0, carry: null }
    ],
    specialists: {
      pioneer: { level: 0, progress: 0, cycles: 0 },
      fisher: { level: 0, progress: 0, cycles: 0 },
      miner: { level: 0, progress: 0, cycles: 0 },
      hunter: { level: 0, progress: 0, cycles: 0 }
    },

    inventory: { ...emptyInventory(), wheat: 4 },
    goods: emptyGoods(),
    autoSell: defaultAutoSell(),

    orders: [],
    perks: { yield: 0, haste: 0, fertile: 0, trade: 0, craft: 0, offline: 0, capital: 0 },

    stats: {
      harvested: 0,
      collected: 0,
      crafted: 0,
      orders: 0,
      prestiges: 0,
      earned: big(0),
      clicks: 0
    },
    settings: { sfx: true, showGrid: false, quality: 'high', autoSellRaw: true, hudLite: false },
    lastOffline: null
  };
  ensureOrders(state);
  return state;
}

/* ---------------- 存档归一化 ---------------- */

const num = (v: unknown, def = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};
const int = (v: unknown, def = 0): number => Math.max(0, Math.floor(num(v, def)));
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export function normalizeState(raw: unknown): GameState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const s = raw as Partial<GameState> & Record<string, unknown>;

  const state: GameState = {
    ...base,
    version: SAVE_VERSION,
    createdAt: int(s.createdAt, Date.now()),
    lastSeen: int(s.lastSeen, Date.now()),
    playTime: num(s.playTime, 0),
    gold: toBig(s.gold),
    stars: int(s.stars, 0),
    prestige: int(s.prestige, 0),
    starsClaimed: int(s.starsClaimed, 0),
    toolLevel: clamp(int(s.toolLevel, 1), 1, 200),
    selectedCrop: (s.selectedCrop && s.selectedCrop in CROPS ? s.selectedCrop : 'wheat') as CropId
  };

  // 天气
  const w = s.weather as { id?: WeatherId; remaining?: number } | undefined;
  const wid = w?.id && w.id in WEATHERS ? w.id : 'sunny';
  state.weather = { id: wid, remaining: clamp(num(w?.remaining, WEATHERS[wid].duration), 0, 300) };

  // 地图等级与畜栏扩建
  state.mapTier = clamp(int(s.mapTier, 0), 0, 4);
  const layout = getLayout(state.mapTier);
  const pl = (s.penLevel ?? {}) as Record<string, unknown>;
  state.penLevel = {
    chicken: clamp(int(pl.chicken, 0), 0, 3),
    sheep: clamp(int(pl.sheep, 0), 0, 3),
    cow: clamp(int(pl.cow, 0), 0, 3),
    bee: clamp(int(pl.bee, 0), 0, 3),
    duck: clamp(int(pl.duck, 0), 0, 3),
    pig: clamp(int(pl.pig, 0), 0, 3),
    turkey: clamp(int(pl.turkey, 0), 0, 3)
  };

  // 农田
  if (Array.isArray(s.plots)) {
    state.plots = s.plots.slice(0, layout.plots.length).map((p, i) => {
      const o = (p ?? {}) as Partial<PlotState>;
      const crop = o.crop && o.crop in CROPS ? o.crop : null;
      const stage = crop ? clamp(int(o.stage, 0), 0, 3) as PlotState['stage'] : 0;
      return { id: i, crop, stage, progress: crop ? clamp(num(o.progress, 0), 0, 1) : 0 };
    });
    if (state.plots.length === 0) state.plots = base.plots;
  }

  // 牲畜
  if (Array.isArray(s.animals)) {
    state.animals = s.animals
      .filter((a) => a && (a as AnimalState).type in ANIMALS)
      .slice(0, 240)
      .map((a, i) => {
        const o = a as AnimalState;
        const z = layout.pens[o.type] ?? { gx: 7, gy: 3, w: 3, h: 2 };
        return {
          id: i,
          type: o.type,
          gx: clamp(num(o.gx, z.gx + z.w / 2), z.gx + 0.3, z.gx + z.w - 0.3),
          gy: clamp(num(o.gy, z.gy + z.h / 2), z.gy + 0.3, z.gy + z.h - 0.3),
          timer: clamp(num(o.timer, 0), 0, 60),
          dirX: clamp(num(o.dirX, 0), -1, 1),
          dirY: clamp(num(o.dirY, 0), -1, 1),
          moveTimer: clamp(num(o.moveTimer, 1), 0, 10)
        };
      });
  }

  // 工坊
  if (Array.isArray(s.buildings)) {
    const seen = new Set<BuildingId>();
    state.buildings = [];
    for (const b of s.buildings as BuildingState[]) {
      if (!b || !(b.id in BUILDINGS) || seen.has(b.id)) continue;
      seen.add(b.id);
      const def = BUILDINGS[b.id];
      const buffers: Partial<Record<ItemId, number>> = {};
      for (const inp of def.inputs) {
        buffers[inp.id] = clamp(int((b.buffers ?? {})[inp.id], 0), 0, 60);
      }
      state.buildings.push({
        id: b.id,
        level: clamp(int(b.level, 1), 1, def.maxLevel),
        buffers,
        progress: clamp(num(b.progress, 0), 0, 1),
        lastOutputAt: int(b.lastOutputAt, 0)
      });
    }
  }

  // 工人
  if (Array.isArray(s.workers) && s.workers.length > 0) {
    state.workers = s.workers.slice(0, 8).map((w, i) => {
      const o = (w ?? {}) as Partial<WorkerState>;
      return {
        id: i,
        gx: num(o.gx, 6.2),
        gy: num(o.gy, 2.4),
        phase: 'idle',
        targetId: -1,
        timer: 0,
        carry: null
      };
    });
  }

  // 专职精灵
  const sp = (s.specialists ?? {}) as Record<string, unknown>;
  for (const id of Object.keys(state.specialists) as SpecialistId[]) {
    const o = (sp[id] ?? {}) as Partial<SpecialistState>;
    const def = SPECIALISTS[id];
    state.specialists[id] = {
      level: clamp(int(o.level, 0), 0, def.maxLevel),
      progress: clamp(num(o.progress, 0), 0, 0.999),
      cycles: int(o.cycles, 0)
    };
  }

  // 库存
  const inv = (s.inventory ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(state.inventory) as RawId[]) {
    state.inventory[k] = clamp(int(inv[k], 0), 0, 999999);
  }
  const gd = (s.goods ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(state.goods) as GoodId[]) {
    state.goods[k] = clamp(int(gd[k], 0), 0, 999999);
  }
  const as = (s.autoSell ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(state.autoSell) as GoodId[]) {
    if (typeof as[k] === 'boolean') state.autoSell[k] = as[k] as boolean;
  }

  // 天赋
  const pk = (s.perks ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(state.perks) as PerkId[]) {
    state.perks[k] = clamp(int(pk[k], 0), 0, PERKS[k].max);
  }

  // 统计
  const st = (s.stats ?? {}) as Record<string, unknown>;
  state.stats = {
    harvested: int(st.harvested, 0),
    collected: int(st.collected, 0),
    crafted: int(st.crafted, 0),
    orders: int(st.orders, 0),
    prestiges: int(st.prestiges, 0),
    earned: toBig(st.earned),
    clicks: int(st.clicks, 0)
  };

  // 设置
  const sg = (s.settings ?? {}) as Record<string, unknown>;
  state.settings = {
    sfx: sg.sfx !== false,
    showGrid: sg.showGrid === true,
    quality: sg.quality === 'low' ? 'low' : 'high',
    autoSellRaw: sg.autoSellRaw !== false,
    hudLite: sg.hudLite === true
  };

  // 订单
  const orders = Array.isArray(s.orders) ? (s.orders as OrderState[]) : [];
  state.orders = orders
    .filter((o) => o && o.need && typeof o.need.id === 'string' && num(o.need.qty, 0) > 0)
    .slice(0, 4)
    .map((o) => ({
      uid: String(o.uid ?? Math.random().toString(36).slice(2)),
      tplId: String(o.tplId ?? 'o_wheat'),
      need: { id: o.need.id, qty: clamp(int(o.need.qty, 1), 1, 99999) },
      gold: toBig(o.gold),
      stars: clamp(int(o.stars, 0), 0, 99)
    }));
  state.orders = [];
  ensureOrders(state);

  const lo = s.lastOffline as GameState['lastOffline'];
  state.lastOffline = lo && typeof lo === 'object' ? { seconds: num(lo.seconds, 0), gold: num(lo.gold, 0), at: num(lo.at, 0) } : null;

  return state;
}

/* ---------------- 转生 ---------------- */

export function applyPrestige(state: GameState): number {
  const gain = pendingStars(state);
  if (gain <= 0) return 0;

  const keptPerks = { ...state.perks };
  const keptSettings = { ...state.settings };
  const keptStats = { ...state.stats };
  const keptStars = state.stars + gain;
  const keptPrestige = state.prestige + 1;
  const keptCreated = state.createdAt;

  const fresh = createInitialState();
  Object.assign(state, fresh);

  state.perks = keptPerks;
  state.settings = keptSettings;
  state.stats = { ...keptStats, prestiges: keptStats.prestiges + 1 };
  state.stars = keptStars;
  state.prestige = keptPrestige;
  state.starsClaimed = 0;
  state.createdAt = keptCreated;
  state.gold = big(startGold(state));
  state.orders = [];
  ensureOrders(state);
  state.lastSeen = Date.now();
  return gain;
}
