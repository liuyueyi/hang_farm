import type { AnimalId, BuildingId } from '../core/types';

/* ============================================================
   地图布局（等轴测网格坐标）
   gx 向右下、gy 向左下，屏幕投影见 IsoGrid
   ============================================================ */

export const TILE_W = 64;
export const TILE_H = 32;

export interface Slot {
  gx: number;
  gy: number;
}

export interface Zone extends Slot {
  w: number;
  h: number;
}

/** 主题区域：森林（林地）、麦田（金黄）、芦苇滩（水域边） */
export interface RegionSpec {
  kind: 'forest' | 'wheatfield' | 'reed';
  gx: number;
  gy: number;
  rx: number;
  ry: number;
}

/** 地形特征：湖泊（椭圆）、河流（归一化折线）、山体（圆形区域）、主题区域 */
export interface TerrainSpec {
  lakes: Array<{ gx: number; gy: number; rx: number; ry: number }>;
  rivers: Array<{ pts: Array<[number, number]>; width: number }>;
  hills: Array<{ gx: number; gy: number; r: number; h: number }>;
  regions?: RegionSpec[];
}

export interface MapLayout {
  tier: number;
  name: string;
  tagline: string;
  /** 主题标签，用于领地面板展示解锁的区域 */
  theme: string;
  /** 该等级解锁的区域特性 */
  features: string[];
  gridW: number;
  gridH: number;
  /** 扩张到该等级所需金币 */
  cost: number;
  /** 扩张到该等级所需的累计收入 */
  unlockEarned: number;
  plots: Slot[];
  buildingIds: BuildingId[];
  buildingSlots: Partial<Record<BuildingId, Slot>>;
  pens: Partial<Record<AnimalId, Zone>>;
  paths: Zone[];
  house: Zone;
  barn: Zone;
  workerSpawn: Slot;
  terrain: TerrainSpec;
}

export const BUILDING_SIZE = { w: 2, h: 2 };

/** 按索引把建筑摆成一行 */
function rowSlots(ids: BuildingId[], gy: number, gx0: number, step: number): Partial<Record<BuildingId, Slot>> {
  const out: Partial<Record<BuildingId, Slot>> = {};
  ids.forEach((id, i) => {
    out[id] = { gx: gx0 + i * step, gy };
  });
  return out;
}

/* ============================================================
   Tier 0 —— 青草小筑 16 × 14
   ============================================================ */

const T0_IDS: BuildingId[] = ['bakery', 'loom', 'dairy', 'apiary', 'cannery', 'starworks'];

const T0: MapLayout = {
  tier: 0,
  name: '青草小筑',
  tagline: '一块浮在云上的小牧场，够种两垄麦子。',
  theme: '🌱 青草牧场',
  features: ['小池塘', '6 农田', '4 畜栏', '6 工坊位'],
  gridW: 16,
  gridH: 14,
  cost: 0,
  unlockEarned: 0,
  plots: (() => {
    const out: Slot[] = [];
    for (let gy = 3; gy <= 6; gy++) for (let gx = 2; gx <= 4; gx++) out.push({ gx, gy });
    return out;
  })(),
  buildingIds: T0_IDS,
  buildingSlots: rowSlots(T0_IDS, 9, 2, 2),
  pens: {
    chicken: { gx: 7, gy: 3, w: 3, h: 2 },
    sheep: { gx: 11, gy: 3, w: 3, h: 3 },
    cow: { gx: 7, gy: 5, w: 3, h: 3 },
    bee: { gx: 11, gy: 6, w: 2, h: 2 }
  },
  paths: [
    { gx: 5, gy: 1, w: 2, h: 8 },
    { gx: 2, gy: 8, w: 12, h: 1 },
    { gx: 5, gy: 2, w: 7, h: 2 },
    { gx: 2, gy: 11, w: 13, h: 1 }
  ],
  house: { gx: 7, gy: 1, w: 2, h: 2 },
  barn: { gx: 10, gy: 1, w: 3, h: 2 },
  workerSpawn: { gx: 6.5, gy: 2.6 },
  terrain: {
    lakes: [{ gx: 1.3, gy: 11.9, rx: 1.5, ry: 1.25 }],
    rivers: [],
    hills: [],
    regions: [{ kind: 'reed', gx: 0.4, gy: 11.6, rx: 2.2, ry: 1.7 }]
  }
};

/* ============================================================
   Tier 1 —— 溪畔牧场 20 × 16
   ============================================================ */

const T1_IDS: BuildingId[] = ['bakery', 'mill', 'loom', 'tailor', 'dairy', 'creamery', 'apiary', 'cannery', 'starworks'];

const T1: MapLayout = {
  tier: 1,
  name: '溪畔牧场',
  tagline: '溪水从南边流进来，岸边多了三间新作坊。',
  theme: '💧 溪流湖泊',
  features: ['湖泊', '河流', '山丘', '芦苇滩', '20 农田', '9 工坊位'],
  gridW: 20,
  gridH: 16,
  cost: 1600,
  unlockEarned: 2000,
  plots: (() => {
    const out: Slot[] = [];
    for (let gy = 3; gy <= 7; gy++) for (let gx = 2; gx <= 5; gx++) out.push({ gx, gy });
    return out;
  })(),
  buildingIds: T1_IDS,
  buildingSlots: rowSlots(T1_IDS, 10, 1, 2),
  pens: {
    chicken: { gx: 7, gy: 3, w: 3, h: 2 },
    sheep: { gx: 11, gy: 3, w: 3, h: 3 },
    cow: { gx: 7, gy: 5, w: 3, h: 3 },
    bee: { gx: 11, gy: 6, w: 2, h: 2 },
    duck: { gx: 14, gy: 3, w: 3, h: 2 }
  },
  paths: [
    { gx: 6, gy: 1, w: 1, h: 9 },
    { gx: 1, gy: 9, w: 18, h: 1 },
    { gx: 1, gy: 12, w: 18, h: 1 }
  ],
  house: { gx: 7, gy: 1, w: 2, h: 2 },
  barn: { gx: 10, gy: 1, w: 3, h: 2 },
  workerSpawn: { gx: 6.5, gy: 2.4 },
  terrain: {
    lakes: [{ gx: 4.6, gy: 13.9, rx: 3.2, ry: 1.35 }],
    rivers: [
      {
        pts: [
          [0.5, 0.84],
          [0.58, 0.9],
          [0.64, 0.95],
          [0.68, 1.0]
        ],
        width: 1.5
      }
    ],
    hills: [{ gx: 0.7, gy: 0.7, r: 1.5, h: 44 }],
    regions: [
      { kind: 'reed', gx: 4.6, gy: 13.6, rx: 4.0, ry: 2.1 },
      { kind: 'reed', gx: 17.5, gy: 14.8, rx: 2.0, ry: 1.6 }
    ]
  }
};

/* ============================================================
   Tier 2 —— 星辉庄园 24 × 18
   ============================================================ */

const T2_IDS: BuildingId[] = [
  'bakery',
  'mill',
  'loom',
  'tailor',
  'dairy',
  'creamery',
  'apiary',
  'cannery',
  'sugarhouse',
  'tavern',
  'starworks',
  'observatory'
];

const T2: MapLayout = {
  tier: 2,
  name: '星辉庄园',
  tagline: '湖泊、河流与远山都在你的地界里，十二间作坊一字排开。',
  theme: '⭐ 星辉庄园',
  features: ['大湖', '双峰山', '30 农田', '12 工坊位', '全部作坊'],
  gridW: 24,
  gridH: 18,
  cost: 42000,
  unlockEarned: 60000,
  plots: (() => {
    const out: Slot[] = [];
    for (let gy = 3; gy <= 8; gy++) for (let gx = 2; gx <= 6; gx++) out.push({ gx, gy });
    return out;
  })(),
  buildingIds: T2_IDS,
  buildingSlots: (() => {
    const out: Partial<Record<BuildingId, Slot>> = {};
    T2_IDS.forEach((id, i) => {
      out[id] = i < 6 ? { gx: 1 + i * 2, gy: 11 } : { gx: 1 + (i - 6) * 2, gy: 14 };
    });
    return out;
  })(),
  pens: {
    chicken: { gx: 8, gy: 3, w: 3, h: 2 },
    sheep: { gx: 12, gy: 3, w: 4, h: 3 },
    cow: { gx: 8, gy: 5, w: 4, h: 3 },
    bee: { gx: 13, gy: 7, w: 3, h: 2 },
    duck: { gx: 17, gy: 3, w: 3, h: 2 }
  },
  paths: [
    { gx: 7, gy: 1, w: 1, h: 10 },
    { gx: 0, gy: 10, w: 24, h: 1 },
    { gx: 0, gy: 13, w: 24, h: 1 },
    { gx: 0, gy: 17, w: 24, h: 1 }
  ],
  house: { gx: 8, gy: 1, w: 2, h: 2 },
  barn: { gx: 11, gy: 1, w: 3, h: 2 },
  workerSpawn: { gx: 7.5, gy: 2.4 },
  terrain: {
    lakes: [
      { gx: 5.2, gy: 15.7, rx: 3.8, ry: 1.5 },
      { gx: 1.6, gy: 9.6, rx: 1.1, ry: 0.9 }
    ],
    rivers: [
      {
        pts: [
          [0.44, 0.87],
          [0.53, 0.91],
          [0.62, 0.95],
          [0.68, 1.0]
        ],
        width: 1.6
      }
    ],
    hills: [
      { gx: 0.6, gy: 0.6, r: 1.9, h: 54 },
      { gx: 2.4, gy: 0.5, r: 1.2, h: 36 }
    ],
    regions: [
      { kind: 'reed', gx: 5.2, gy: 15.4, rx: 4.6, ry: 2.0 },
      { kind: 'reed', gx: 20.0, gy: 16.5, rx: 2.4, ry: 1.6 }
    ]
  }
};

/* ============================================================
   Tier 3 —— 翠林秘境 28 × 20（森林主题）
   ============================================================ */

const T3_IDS: BuildingId[] = [
  'bakery', 'mill', 'loom', 'tailor', 'dairy', 'creamery', 'apiary',
  'cannery', 'sugarhouse', 'tavern', 'starworks', 'observatory',
  // 森林与池塘带来的野味产业
  'smokehouse', 'fishery'
];

const T3: MapLayout = {
  tier: 3,
  name: '翠林秘境',
  tagline: '北边的古树林立，鹿与狐狸在林间穿行，林下还藏着蘑菇。',
  theme: '🌲 翠林秘境',
  features: ['森林地带', '野生动物', '猎人据点', '渔夫据点', '36 农田', '14 工坊位'],
  gridW: 28,
  gridH: 20,
  cost: 2600000,
  unlockEarned: 4000000,
  plots: (() => {
    const out: Slot[] = [];
    for (let gy = 3; gy <= 9; gy++) for (let gx = 2; gx <= 7; gx++) out.push({ gx, gy });
    return out;
  })(),
  buildingIds: T3_IDS,
  buildingSlots: (() => {
    const out: Partial<Record<BuildingId, Slot>> = {};
    T3_IDS.forEach((id, i) => {
      out[id] = i < 7 ? { gx: 1 + i * 2, gy: 12 } : { gx: 1 + (i - 7) * 2, gy: 15 };
    });
    return out;
  })(),
  pens: {
    chicken: { gx: 9, gy: 3, w: 3, h: 2 },
    sheep: { gx: 13, gy: 3, w: 4, h: 3 },
    cow: { gx: 9, gy: 5, w: 4, h: 3 },
    bee: { gx: 14, gy: 7, w: 3, h: 2 },
    duck: { gx: 18, gy: 4, w: 3, h: 2 },
    pig: { gx: 22, gy: 3, w: 3, h: 2 },
    turkey: { gx: 22, gy: 6, w: 3, h: 2 }
  },
  paths: [
    { gx: 8, gy: 1, w: 1, h: 11 },
    { gx: 0, gy: 11, w: 28, h: 1 },
    { gx: 0, gy: 14, w: 28, h: 1 },
    { gx: 0, gy: 18, w: 28, h: 1 }
  ],
  house: { gx: 9, gy: 1, w: 2, h: 2 },
  barn: { gx: 12, gy: 1, w: 3, h: 2 },
  workerSpawn: { gx: 8.5, gy: 2.4 },
  terrain: {
    lakes: [
      { gx: 6.0, gy: 17.2, rx: 3.6, ry: 1.5 },
      { gx: 1.6, gy: 9.6, rx: 1.2, ry: 1.0 }
    ],
    rivers: [
      { pts: [[0.5, 0.88], [0.58, 0.92], [0.64, 0.96], [0.67, 1.0]], width: 1.5 }
    ],
    hills: [
      { gx: 0.6, gy: 0.6, r: 1.8, h: 50 },
      { gx: 2.3, gy: 0.5, r: 1.1, h: 34 }
    ],
    regions: [
      { kind: 'forest', gx: 21, gy: 3, rx: 6.5, ry: 5.5 },
      { kind: 'forest', gx: 3.5, gy: 12.5, rx: 3.0, ry: 2.4 },
      { kind: 'reed', gx: 6.0, gy: 17.0, rx: 4.4, ry: 2.0 }
    ]
  }
};

/* ============================================================
   Tier 4 —— 金穗原野 32 × 22（麦田主题）
   ============================================================ */

const T4_IDS: BuildingId[] = [
  'bakery', 'mill', 'loom', 'tailor', 'dairy', 'creamery', 'apiary',
  'cannery', 'sugarhouse', 'tavern', 'starworks', 'observatory',
  'smokehouse', 'fishery', 'forge'
];

const T4: MapLayout = {
  tier: 4,
  name: '金穗原野',
  tagline: '一望无际的金色麦浪，风车与干草堆铺满了整个地平线。',
  theme: '🌾 金穗麦田',
  features: ['麦田地带', '风车', '矿脉山脚', '42 农田', '15 工坊位', '干草堆'],
  gridW: 32,
  gridH: 22,
  cost: 180000000,
  unlockEarned: 260000000,
  plots: (() => {
    const out: Slot[] = [];
    for (let gy = 3; gy <= 10; gy++) for (let gx = 2; gx <= 8; gx++) out.push({ gx, gy });
    return out;
  })(),
  buildingIds: T4_IDS,
  buildingSlots: (() => {
    const out: Partial<Record<BuildingId, Slot>> = {};
    T4_IDS.forEach((id, i) => {
      out[id] = i < 7 ? { gx: 1 + i * 2, gy: 13 } : { gx: 1 + (i - 7) * 2, gy: 16 };
    });
    return out;
  })(),
  pens: {
    chicken: { gx: 10, gy: 3, w: 3, h: 2 },
    sheep: { gx: 14, gy: 3, w: 4, h: 3 },
    cow: { gx: 10, gy: 5, w: 4, h: 3 },
    bee: { gx: 15, gy: 8, w: 3, h: 2 },
    duck: { gx: 19, gy: 4, w: 3, h: 2 },
    pig: { gx: 23, gy: 3, w: 3, h: 2 },
    turkey: { gx: 23, gy: 6, w: 3, h: 2 }
  },
  paths: [
    { gx: 9, gy: 1, w: 1, h: 12 },
    { gx: 0, gy: 12, w: 32, h: 1 },
    { gx: 0, gy: 15, w: 32, h: 1 },
    { gx: 0, gy: 20, w: 32, h: 1 }
  ],
  house: { gx: 10, gy: 1, w: 2, h: 2 },
  barn: { gx: 13, gy: 1, w: 3, h: 2 },
  workerSpawn: { gx: 9.5, gy: 2.4 },
  terrain: {
    lakes: [
      { gx: 7.0, gy: 19.2, rx: 4.0, ry: 1.5 },
      { gx: 1.8, gy: 10.6, rx: 1.2, ry: 1.0 }
    ],
    rivers: [
      { pts: [[0.52, 0.9], [0.6, 0.94], [0.66, 0.97], [0.69, 1.0]], width: 1.4 }
    ],
    hills: [
      { gx: 0.6, gy: 0.6, r: 1.7, h: 46 }
    ],
    regions: [
      { kind: 'wheatfield', gx: 21, gy: 4, rx: 8.5, ry: 6.0 },
      { kind: 'wheatfield', gx: 4, gy: 13.5, rx: 3.5, ry: 2.0 },
      { kind: 'reed', gx: 7.0, gy: 19.0, rx: 4.8, ry: 2.0 }
    ]
  }
};

export const MAP_TIERS: MapLayout[] = [T0, T1, T2, T3, T4];
export const MAX_TIER = MAP_TIERS.length - 1;

const cache = new Map<number, MapLayout>();

export function getLayout(tier: number): MapLayout {
  const t = Math.max(0, Math.min(MAX_TIER, Math.floor(tier) || 0));
  const hit = cache.get(t);
  if (hit) return hit;
  cache.set(t, MAP_TIERS[t]);
  return MAP_TIERS[t];
}

export function layoutOf(state: { mapTier: number }): MapLayout {
  return getLayout(state.mapTier);
}

/* ---------------- 查询工具 ---------------- */

export function inZone(z: Zone, gx: number, gy: number): boolean {
  return gx >= z.gx && gx < z.gx + z.w && gy >= z.gy && gy < z.gy + z.h;
}

export function penAt(layout: MapLayout, gx: number, gy: number): AnimalId | null {
  for (const key of Object.keys(layout.pens) as AnimalId[]) {
    const z = layout.pens[key];
    if (z && inZone(z, gx, gy)) return key;
  }
  return null;
}

export function isPath(layout: MapLayout, gx: number, gy: number): boolean {
  return layout.paths.some((p) => inZone(p, gx, gy));
}

/** 是否被道路 / 畜栏 / 建筑 / 地标 / 农田占用（不含开荒营地） */
export function isBuiltOver(layout: MapLayout, gx: number, gy: number): boolean {
  if (isPath(layout, gx, gy)) return true;
  if (penAt(layout, gx, gy)) return true;
  if (inZone(layout.house, gx, gy) || inZone(layout.barn, gx, gy)) return true;
  for (const id of Object.keys(layout.buildingSlots) as BuildingId[]) {
    const s = layout.buildingSlots[id];
    if (s && inZone({ gx: s.gx, gy: s.gy, w: BUILDING_SIZE.w, h: BUILDING_SIZE.h }, gx, gy)) return true;
  }
  for (const p of layout.plots) {
    if (Math.floor(p.gx) === Math.floor(gx) && Math.floor(p.gy) === Math.floor(gy)) return true;
  }
  return false;
}

/** 是否被功能区（含开荒营地）占用，装饰物不应生成在这些格子上 */
export function isOccupied(layout: MapLayout, gx: number, gy: number): boolean {
  if (isBuiltOver(layout, gx, gy)) return true;
  return inZone(campZone(layout), gx, gy);
}

/**
 * 开荒营地占用的格子：地图东南角的帐篷与界碑。
 * 装饰物不会长在这里，避免树把帐篷挡住。
 */
export function campZone(layout: MapLayout): Zone {
  return { gx: layout.gridW - 3.8, gy: layout.gridH - 2.9, w: 3.6, h: 2.7 };
}
