import {
  BUILDING_SIZE,
  inZone,
  isOccupied,
  isPath,
  penAt,
  type MapLayout,
  type RegionSpec,
  type TerrainSpec
} from '../data/layout';
import type { BuildingId } from './types';

/* ============================================================
   地形生成
   把 MapLayout.terrain 里的湖泊 / 河流 / 山体栅格化成逐格地表类型
   ============================================================ */

export type TileKind =
  | 'grass'
  | 'path'
  | 'pasture'
  | 'water'
  | 'shallow'
  | 'rock'
  | 'soil'
  | 'forest'
  | 'wheatfield'
  | 'reed';

export interface TerrainGrid {
  w: number;
  h: number;
  kinds: TileKind[][];
  hills: TerrainSpec['hills'];
  /** 主题区域（用于装饰层按区域布置树/麦穗/芦苇） */
  regions: RegionSpec[];
}

const NONE = 0;
const SHALLOW = 1;
const DEEP = 2;
const ROCK = 3;
const ROCK_EDGE = 4;

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 河流折线（归一化）→ 网格坐标点列 */
function riverPoints(river: TerrainSpec['rivers'][number], w: number, h: number): Array<[number, number]> {
  return river.pts.map(([x, y]) => [x * w, y * h] as [number, number]);
}

function riverDist(px: number, py: number, pts: Array<[number, number]>): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = segDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * 判断网格点是否落在某个椭圆主题区域内。
 * 区域是插槽式的：只影响空白草地，不改变湖泊/山体/道路。
 */
function regionAt(regions: RegionSpec[] | undefined, gx: number, gy: number): RegionSpec['kind'] | null {
  if (!regions) return null;
  for (const r of regions) {
    const d = ((gx + 0.5 - r.gx) / r.rx) ** 2 + ((gy + 0.5 - r.gy) / r.ry) ** 2;
    if (d <= 1) return r.kind;
  }
  return null;
}

export function buildTerrain(layout: MapLayout): TerrainGrid {
  const w = layout.gridW;
  const h = layout.gridH;
  const mask: number[][] = Array.from({ length: h }, () => new Array<number>(w).fill(NONE));

  // ---- 湖泊：椭圆 + 岸边过渡 ----
  for (const lake of layout.terrain.lakes) {
    for (let gy = 0; gy < h; gy++) {
      for (let gx = 0; gx < w; gx++) {
        const cx = gx + 0.5;
        const cy = gy + 0.5;
        const d = ((cx - lake.gx) / lake.rx) ** 2 + ((cy - lake.gy) / lake.ry) ** 2;
        if (d <= 1) mask[gy][gx] = Math.max(mask[gy][gx], DEEP);
        else if (d <= 1.75) mask[gy][gx] = Math.max(mask[gy][gx], SHALLOW);
      }
    }
  }

  // ---- 河流：折线距离场 ----
  for (const river of layout.terrain.rivers) {
    const pts = riverPoints(river, w, h);
    const half = river.width / 2;
    for (let gy = 0; gy < h; gy++) {
      for (let gx = 0; gx < w; gx++) {
        const d = riverDist(gx + 0.5, gy + 0.5, pts);
        if (d <= half) mask[gy][gx] = Math.max(mask[gy][gx], DEEP);
        else if (d <= half + 0.75) mask[gy][gx] = Math.max(mask[gy][gx], SHALLOW);
      }
    }
  }

  // ---- 山体：圆形区域 ----
  for (const hill of layout.terrain.hills) {
    for (let gy = 0; gy < h; gy++) {
      for (let gx = 0; gx < w; gx++) {
        const d = Math.hypot(gx + 0.5 - hill.gx, gy + 0.5 - hill.gy);
        if (d <= hill.r) {
          if (mask[gy][gx] < DEEP) mask[gy][gx] = ROCK;
        } else if (d <= hill.r + 0.55) {
          if (mask[gy][gx] < DEEP) mask[gy][gx] = Math.max(mask[gy][gx], ROCK_EDGE);
        }
      }
    }
  }

  // ---- 合成地表类型（水 > 岩 > 路 > 牧草 > 草地）----
  const kinds: TileKind[][] = Array.from({ length: h }, () => new Array<TileKind>(w).fill('grass'));
  for (let gy = 0; gy < h; gy++) {
    for (let gx = 0; gx < w; gx++) {
      const m = mask[gy][gx];
      if (m === DEEP) {
        kinds[gy][gx] = 'water';
      } else if (m === SHALLOW) {
        kinds[gy][gx] = 'shallow';
      } else if (m === ROCK) {
        kinds[gy][gx] = 'rock';
      } else if (m === ROCK_EDGE) {
        kinds[gy][gx] = 'rock';
      } else if (isPath(layout, gx, gy)) {
        kinds[gy][gx] = 'path';
      } else if (penAt(layout, gx, gy)) {
        kinds[gy][gx] = 'pasture';
      } else if (!isOccupied(layout, gx, gy)) {
        const region = regionAt(layout.terrain.regions, gx, gy);
        if (region) kinds[gy][gx] = region;
      }
    }
  }

  // 主题区域不应盖住农田/建筑/地标：这些格强制回草地（由下方 forceGrass 统一处理）

  // ---- 地标与建筑所在格强制铺草地（避免水面/岩石压到房子底下）----
  const forceGrass = (z: { gx: number; gy: number; w: number; h: number }) => {
    for (let gy = Math.floor(z.gy); gy < Math.ceil(z.gy + z.h); gy++) {
      for (let gx = Math.floor(z.gx); gx < Math.ceil(z.gx + z.w); gx++) {
        if (gy < 0 || gy >= h || gx < 0 || gx >= w) continue;
        const k = kinds[gy][gx];
        if (k === 'water' || k === 'shallow' || k === 'rock') {
          kinds[gy][gx] = 'grass';
        }
      }
    }
  };
  forceGrass(layout.house);
  forceGrass(layout.barn);
  for (const id of Object.keys(layout.buildingSlots) as BuildingId[]) {
    const s = layout.buildingSlots[id];
    if (s) forceGrass({ gx: s.gx, gy: s.gy, w: BUILDING_SIZE.w, h: BUILDING_SIZE.h });
  }
  for (const p of layout.plots) {
    const gx = Math.floor(p.gx);
    const gy = Math.floor(p.gy);
    if (gy >= 0 && gy < h && gx >= 0 && gx < w) {
      if (kinds[gy][gx] === 'water' || kinds[gy][gx] === 'shallow' || kinds[gy][gx] === 'rock') {
        kinds[gy][gx] = 'grass';
      }
    }
  }

  return { w, h, kinds, hills: layout.terrain.hills, regions: layout.terrain.regions ?? [] };
}

/** 主题地表（森林/麦田/芦苇）都是可通行的陆地 */
export function isThemeLand(k: TileKind): boolean {
  return k === 'forest' || k === 'wheatfield' || k === 'reed';
}

export function kindAt(grid: TerrainGrid, gx: number, gy: number): TileKind {
  if (gy < 0 || gy >= grid.h || gx < 0 || gx >= grid.w) return 'grass';
  return grid.kinds[gy][gx];
}

/** 该格是否可通行（工人/牲畜不该走进水里或山里） */
export function walkable(grid: TerrainGrid, gx: number, gy: number): boolean {
  const k = kindAt(grid, gx, gy);
  return k !== 'water' && k !== 'rock';
}

/** 畜栏区域是否被水/山占用（用于提示玩家地形会限制放牧） */
export function penBlocked(grid: TerrainGrid, z: { gx: number; gy: number; w: number; h: number }): number {
  let n = 0;
  for (let gy = Math.floor(z.gy); gy < Math.ceil(z.gy + z.h); gy++) {
    for (let gx = Math.floor(z.gx); gx < Math.ceil(z.gx + z.w); gx++) {
      if (!walkable(grid, gx, gy)) n++;
    }
  }
  return n;
}

export function isInZone(z: { gx: number; gy: number; w: number; h: number }, gx: number, gy: number): boolean {
  return inZone(z, gx, gy);
}
