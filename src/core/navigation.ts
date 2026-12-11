import type { BuildingId } from './types';
import { BUILDING_SIZE, type MapLayout } from '../data/layout';
import { buildTerrain, walkable, type TerrainGrid } from './terrain';

/* ============================================================
   导航网格
   工人不能直直线穿过水面、山体、农舍和工坊；这里把可通行
   区域栅格化，并用 A* 给出沿瓦片中心的路径。
   ============================================================ */

export interface Point {
  gx: number;
  gy: number;
}

export interface NavGrid {
  w: number;
  h: number;
  terrain: TerrainGrid;
  blocked: boolean[][];
}

export function buildNavGrid(
  layout: MapLayout,
  terrain: TerrainGrid = buildTerrain(layout),
  builtBuildings?: Iterable<BuildingId>
): NavGrid {
  const w = layout.gridW;
  const h = layout.gridH;
  const blocked: boolean[][] = Array.from({ length: h }, () => new Array<boolean>(w).fill(false));

  for (let gy = 0; gy < h; gy++) {
    for (let gx = 0; gx < w; gx++) {
      blocked[gy][gx] = !walkable(terrain, gx, gy);
    }
  }

  const blockZone = (z: { gx: number; gy: number; w: number; h: number }): void => {
    for (let gy = Math.floor(z.gy); gy < Math.ceil(z.gy + z.h); gy++) {
      for (let gx = Math.floor(z.gx); gx < Math.ceil(z.gx + z.w); gx++) {
        if (gy >= 0 && gy < h && gx >= 0 && gx < w) blocked[gy][gx] = true;
      }
    }
  };

  blockZone(layout.house);
  blockZone(layout.barn);
  // 只有已建成的工坊才是障碍；空地标记可以走过去，否则一排空位会把地图拦腰截断
  const built = builtBuildings ? new Set(builtBuildings) : null;
  for (const id of Object.keys(layout.buildingSlots) as BuildingId[]) {
    if (built && !built.has(id)) continue;
    const s = layout.buildingSlots[id];
    if (s) blockZone({ gx: s.gx, gy: s.gy, w: BUILDING_SIZE.w, h: BUILDING_SIZE.h });
  }

  return { w, h, terrain, blocked };
}

export function blockedAt(nav: NavGrid, gx: number, gy: number): boolean {
  const x = Math.floor(gx);
  const y = Math.floor(gy);
  if (x < 0 || y < 0 || x >= nav.w || y >= nav.h) return true;
  return nav.blocked[y][x];
}

/** 目标格被占时，找附近最近的可站立格 */
function nearestOpen(nav: NavGrid, gx: number, gy: number): { gx: number; gy: number } {
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  for (let r = 0; r <= 8; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= nav.w || y >= nav.h) continue;
        if (!nav.blocked[y][x]) return { gx: x + 0.5, gy: y + 0.5 };
      }
    }
  }
  return { gx, gy };
}

const DIRS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
];

/** A*：返回瓦片中心点列，最后追加精确目标点 */
export function findPath(nav: NavGrid, from: Point, to: Point): Point[] {
  const sx = Math.floor(from.gx);
  const sy = Math.floor(from.gy);
  const goal = blockedAt(nav, to.gx, to.gy) ? nearestOpen(nav, to.gx, to.gy) : to;
  const tx = Math.floor(goal.gx);
  const ty = Math.floor(goal.gy);
  if (sx < 0 || sy < 0 || sx >= nav.w || sy >= nav.h) return [{ ...goal }];

  const start = sy * nav.w + sx;
  const target = ty * nav.w + tx;
  if (start === target) return [{ ...goal }];

  const size = nav.w * nav.h;
  const gScore = new Float64Array(size).fill(Infinity);
  const fScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const open: number[] = [start];
  const heuristic = (x: number, y: number): number => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  gScore[start] = 0;
  fScore[start] = heuristic(sx, sy);

  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[best]]) best = i;
    }
    const cur = open.splice(best, 1)[0];
    if (cur === target) break;
    closed[cur] = 1;
    const cx = cur % nav.w;
    const cy = Math.floor(cur / nav.w);

    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= nav.w || ny >= nav.h) continue;
      const nid = ny * nav.w + nx;
      if (closed[nid] || nav.blocked[ny][nx]) continue;
      // 斜向移动不能从两个障碍之间“切角”穿过去
      if (dx && dy && (nav.blocked[cy][nx] || nav.blocked[ny][cx])) continue;
      const step = dx && dy ? Math.SQRT2 : 1;
      const ng = gScore[cur] + step;
      if (ng < gScore[nid]) {
        cameFrom[nid] = cur;
        gScore[nid] = ng;
        fScore[nid] = ng + heuristic(nx, ny);
        if (open.indexOf(nid) < 0) open.push(nid);
      }
    }
  }

  if (cameFrom[target] < 0 && target !== start) return [{ ...goal }];

  const points: Point[] = [];
  let node = target;
  while (node !== start && node >= 0) {
    points.push({ gx: (node % nav.w) + 0.5, gy: Math.floor(node / nav.w) + 0.5 });
    node = cameFrom[node];
  }
  points.reverse();
  points.push({ ...goal });
  return points;
}

/** 工坊的“门口”：优先站在 footprint 前方的可通行格，避免工人走进建筑内部 */
export function buildingApproach(nav: NavGrid, layout: MapLayout, id: BuildingId): Point {
  const s = layout.buildingSlots[id];
  if (!s) return { gx: layout.workerSpawn.gx, gy: layout.workerSpawn.gy };
  const candidates: Array<[number, number]> = [
    [s.gx + 1, s.gy + 2],
    [s.gx + 2, s.gy + 1],
    [s.gx, s.gy + 1],
    [s.gx + 1, s.gy - 1],
    [s.gx + 2, s.gy + 2],
    [s.gx, s.gy],
    [s.gx + 2, s.gy],
    [s.gx, s.gy + 2]
  ];
  for (const [gx, gy] of candidates) {
    if (!blockedAt(nav, gx, gy)) return { gx: gx + 0.5, gy: gy + 0.5 };
  }
  return nearestOpen(nav, s.gx + 1, s.gy + 2);
}
