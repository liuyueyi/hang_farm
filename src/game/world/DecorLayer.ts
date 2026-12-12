import Phaser from 'phaser';
import {
  BUILDING_SIZE,
  inZone,
  isOccupied,
  TILE_H,
  TILE_W,
  type MapLayout,
  type Zone
} from '../../data/layout';
import type { AnimalId, GameState } from '../../core/types';
import { TEX, BUILDING_ANCHOR } from '../art/textures';
import { isoX, isoY, tileCenter } from './IsoGrid';
import { kindAt, type TerrainGrid } from '../../core/terrain';
import { mulberry32 } from '../art/pixel';

/** 装饰层：树木、栅栏、路灯、房屋、山体等静态布景 */
export class DecorLayer {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private glows: Array<{ img: Phaser.GameObjects.Image; base: number }> = [];
  private fences = new Map<AnimalId, Phaser.GameObjects.Image[]>();
  private fenceSig = '';

  constructor(
    private scene: Phaser.Scene,
    layout: MapLayout,
    terrain: TerrainGrid,
    private state: GameState
  ) {
    this.buildMountains(layout, terrain);
    this.buildLandmarks(layout);
    this.buildFences(layout);
    this.buildScatter(layout, terrain);
    this.buildLamps(layout);
    this.buildProps(layout, terrain);
  }

  /* ---------------- 山体 ---------------- */

  private buildMountains(layout: MapLayout, terrain: TerrainGrid): void {
    const hills = [...terrain.hills].sort((a, b) => a.gy - b.gy);
    hills.forEach((hill, i) => {
      const c = tileCenter(hill.gx, hill.gy);
      const scale = (hill.r * 1.55) / 1.9;
      const shadow = this.scene.add.image(c.x, c.y + 6, TEX.shadow).setScale(hill.r * 2.6, hill.r * 1.2);
      shadow.setDepth(c.y - 0.3).setAlpha(0.42);
      const m = this.scene.add.image(c.x, c.y + 4, TEX.mountain(i % 3));
      m.setOrigin(0.5, 0.94).setScale(scale).setDepth(c.y);
      this.objs.push(shadow, m);
    });
    void layout;
  }

  /* ---------------- 农舍与谷仓 ---------------- */

  private buildLandmarks(layout: MapLayout): void {
    const place = (key: string, anchorKey: string, z: Zone) => {
      const a = BUILDING_ANCHOR[anchorKey];
      if (!a) return;
      const fx = z.gx + z.w;
      const fy = z.gy + z.h;
      const x = isoX(fx, fy);
      const y = isoY(fx, fy);
      const img = this.scene.add.image(x, y, key);
      img.setOrigin(a.ox / a.w, a.oy / a.h);
      img.setDepth(y);
      this.objs.push(img);
    };
    place(TEX.house, 'house', layout.house);
    place(TEX.barn, 'barn', layout.barn);
  }

  /* ---------------- 栅栏 ---------------- */

  private addFence(gx: number, gy: number, dir: 1 | -1, near: boolean, type: AnimalId): void {
    const tx = isoX(gx, gy);
    const ty = isoY(gx, gy);
    const x = tx + (dir > 0 ? TILE_W / 4 : -TILE_W / 4);
    const y = ty + TILE_H / 4;
    const img = this.scene.add.image(x, y, TEX.fence(dir));
    img.setOrigin(0.5, 0.62);
    // 近侧栅栏压住牲畜，远侧栅栏被牲畜挡住，避免站在栅栏上
    img.setDepth(y + (near ? TILE_H / 2 : 0));
    this.objs.push(img);
    const list = this.fences.get(type) ?? [];
    list.push(img);
    this.fences.set(type, list);
  }

  private fenceZone(z: Zone, type: AnimalId): void {
    for (let gx = z.gx; gx < z.gx + z.w; gx++) {
      this.addFence(gx, z.gy, 1, false, type);
      this.addFence(gx, z.gy + z.h, 1, true, type);
    }
    for (let gy = z.gy; gy < z.gy + z.h; gy++) {
      this.addFence(z.gx, gy, -1, false, type);
      this.addFence(z.gx + z.w, gy, -1, true, type);
    }
  }

  private buildFences(layout: MapLayout): void {
    for (const key of Object.keys(layout.pens) as AnimalId[]) {
      const z = layout.pens[key];
      if (z) this.fenceZone(z, key);
    }
    this.syncFences(this.state);
  }

  /** 空畜栏只留淡淡的规划线，养上动物后才显示完整栅栏 */
  syncFences(state: GameState): void {
    const active = new Set(state.animals.map((a) => a.type));
    const sig = [...active].sort().join(',');
    if (sig === this.fenceSig) return;
    this.fenceSig = sig;
    for (const [type, list] of this.fences) {
      const alpha = active.has(type) ? 1 : 0.26;
      for (const img of list) img.setAlpha(alpha);
    }
  }

  /* ---------------- 程序化散布：树 / 灌木 / 石头 / 花 ---------------- */

  private buildScatter(layout: MapLayout, terrain: TerrainGrid): void {
    const rnd = mulberry32(1337 + layout.tier * 977);

    const regionAt = (gx: number, gy: number): string | null => {
      for (const r of terrain.regions) {
        const d = ((gx + 0.5 - r.gx) / r.rx) ** 2 + ((gy + 0.5 - r.gy) / r.ry) ** 2;
        if (d <= 1) return r.kind;
      }
      return null;
    };

    const nearOccupied = (gx: number, gy: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (isOccupied(layout, gx + dx, gy + dy)) return true;
        }
      }
      return false;
    };

    for (let gy = 0; gy < layout.gridH; gy++) {
      for (let gx = 0; gx < layout.gridW; gx++) {
        const kind = kindAt(terrain, gx, gy);
        if (nearOccupied(gx, gy)) continue;

        const jx = (rnd() - 0.5) * 0.7;
        const jy = (rnd() - 0.5) * 0.7;
        const c = tileCenter(gx + 0.5 + jx, gy + 0.5 + jy);

        // 主题区域专用布景
        if (kind === 'forest') {
          if (rnd() < 0.42) {
            const variant = Math.floor(rnd() * 3);
            const shadow = this.scene.add.image(c.x, c.y + 2, TEX.shadow).setScale(1.4, 1.1);
            shadow.setDepth(c.y - 0.2).setAlpha(0.5);
            const tree = this.scene.add.image(c.x, c.y + 3, TEX.tree(variant));
            tree.setOrigin(0.5, 0.9).setDepth(c.y);
            if (rnd() < 0.25) tree.setScale(0.88);
            this.objs.push(shadow, tree);
          } else if (rnd() < 0.5) {
            const img = this.scene.add.image(c.x, c.y + 2, TEX.berry(Math.floor(rnd() * 2))).setOrigin(0.5, 0.85);
            img.setDepth(c.y);
            this.objs.push(img);
          } else if (rnd() < 0.4) {
            const img = this.scene.add.image(c.x, c.y + 2, TEX.mushroom).setOrigin(0.5, 0.9).setScale(0.9);
            img.setDepth(c.y);
            this.objs.push(img);
          }
          continue;
        }
        if (kind === 'wheatfield') {
          if (rnd() < 0.16) {
            const img = this.scene.add.image(c.x, c.y + 2, TEX.prop('haystack')).setOrigin(0.5, 0.88);
            img.setDepth(c.y);
            this.objs.push(img);
          } else if (rnd() < 0.3) {
            // 麦穗丛：复用成熟作物贴图点缀
            const img = this.scene.add.image(c.x, c.y + 2, TEX.crop('wheat', 3)).setOrigin(0.5, 0.9).setScale(1.1);
            img.setDepth(c.y);
            this.objs.push(img);
          }
          continue;
        }
        if (kind === 'reed') {
          if (rnd() < 0.38) {
            const img = this.scene.add.image(c.x, c.y + 2, TEX.prop('basket_wheat')).setOrigin(0.5, 0.9).setScale(0.7);
            img.setDepth(c.y);
            this.objs.push(img);
          }
          continue;
        }
        if (kind !== 'grass') continue;

        const roll = rnd();

        if (roll < 0.13) {
          const variant = Math.floor(rnd() * 3);
          const shadow = this.scene.add.image(c.x, c.y + 2, TEX.shadow).setScale(1.3, 1.1);
          shadow.setDepth(c.y - 0.2).setAlpha(0.5);
          const tree = this.scene.add.image(c.x, c.y + 4, TEX.tree(variant));
          tree.setOrigin(0.5, 0.9).setDepth(c.y);
          if (rnd() < 0.3) tree.setScale(0.85);
          this.objs.push(shadow, tree);
        } else if (roll < 0.2) {
          const img = this.scene.add.image(c.x, c.y + 2, TEX.bush).setOrigin(0.5, 0.85);
          img.setDepth(c.y);
          this.objs.push(img);
        } else if (roll < 0.225) {
          const img = this.scene.add.image(c.x, c.y + 2, TEX.rock).setOrigin(0.5, 0.85);
          img.setDepth(c.y);
          this.objs.push(img);
        } else if (roll < 0.36) {
          for (let k = 0; k < 3; k++) {
            const fx = c.x + (k - 1) * 13;
            const fy = c.y + (k % 2) * 6;
            const img = this.scene.add
              .image(fx, fy + 2, TEX.flower(Math.floor(rnd() * 4)))
              .setOrigin(0.5, 0.95);
            img.setDepth(fy);
            this.objs.push(img);
          }
        }
      }
    }
  }

  /* ---------------- 路灯：沿道路边缘放置 ---------------- */

  private buildLamps(layout: MapLayout): void {
    let idx = 0;
    for (const p of layout.paths) {
      for (let gx = p.gx; gx < p.gx + p.w; gx++) {
        for (let gy = p.gy; gy < p.gy + p.h; gy++) {
          idx += 1;
          if (idx % 13 !== 0) continue;
          if (isOccupied(layout, gx, gy - 1) || isOccupied(layout, gx + 1, gy)) continue;
          const c = tileCenter(gx + 0.5, gy + 0.5);
          const img = this.scene.add.image(c.x, c.y + 2, TEX.lamp).setOrigin(0.5, 0.92);
          img.setDepth(c.y);
          const glow = this.scene.add.image(c.x, c.y - 34, TEX.glow).setScale(0.7).setAlpha(0.32);
          glow.setDepth(c.y - 1).setBlendMode(Phaser.BlendModes.ADD);
          this.glows.push({ img: glow, base: 0.32 });
          this.objs.push(img, glow);
        }
      }
    }
  }

  /* ---------------- 零散道具 ---------------- */

  private buildProps(layout: MapLayout, terrain: TerrainGrid): void {
    const spot = (gx: number, gy: number): { x: number; y: number } | null => {
      const gxr = Math.round(gx);
      const gyr = Math.round(gy);
      if (gxr < 0 || gxr >= layout.gridW || gyr < 0 || gyr >= layout.gridH) return null;
      if (isOccupied(layout, gxr, gyr)) return null;
      return tileCenter(gx, gy);
    };

    const extras: Array<{ key: string; gx: number; gy: number; oy: number }> = [
      { key: TEX.scarecrow, gx: 1.6, gy: 3.4, oy: 0.92 },
      { key: TEX.well, gx: 5.6, gy: 8.6, oy: 0.9 },
      { key: TEX.hay, gx: 9.4, gy: 1.6, oy: 0.88 }
    ];
    for (const e of extras) {
      const c = spot(e.gx, e.gy);
      if (!c) continue;
      const img = this.scene.add.image(c.x, c.y + 2, e.key).setOrigin(0.5, e.oy);
      img.setDepth(c.y);
      this.objs.push(img);
    }

    // 果篮 / 木箱 / 麻袋：堆在谷仓与工坊区附近，增添生活气息
    const props: Array<{ key: string; gx: number; gy: number; oy: number; scale: number }> = [
      { key: TEX.prop('basket_carrot'), gx: layout.barn.gx - 0.7, gy: layout.barn.gy + layout.barn.h + 0.4, oy: 0.85, scale: 1 },
      { key: TEX.prop('basket_wheat'), gx: layout.barn.gx + 0.6, gy: layout.barn.gy + layout.barn.h + 0.5, oy: 0.85, scale: 1 },
      { key: TEX.prop('crates'), gx: layout.barn.gx + layout.barn.w + 0.3, gy: layout.barn.gy + layout.barn.h + 0.2, oy: 0.88, scale: 1 },
      { key: TEX.prop('sack'), gx: layout.barn.gx - 1.1, gy: layout.barn.gy + layout.barn.h + 0.1, oy: 0.9, scale: 0.9 }
    ];
    for (const p of props) {
      const c = spot(p.gx, p.gy);
      if (!c) continue;
      const img = this.scene.add.image(c.x, c.y + 2, p.key).setOrigin(0.5, p.oy).setScale(p.scale);
      img.setDepth(c.y);
      this.objs.push(img);
    }

    // 棕榈树：池塘/湖泊边（水域附近的草地格）
    const waterSpots = terrain.regions.some((r) => r.kind === 'reed');
    if (waterSpots) {
      const r = terrain.regions.find((x) => x.kind === 'reed')!;
      const c = spot(r.gx + r.rx * 0.7, r.gy - r.ry * 0.7);
      if (c) {
        const shadow = this.scene.add.image(c.x, c.y + 2, TEX.shadow).setScale(1.5, 1.2).setAlpha(0.45);
        shadow.setDepth(c.y - 0.2);
        const palm = this.scene.add.image(c.x, c.y + 3, TEX.palm(0)).setOrigin(0.5, 0.92);
        palm.setDepth(c.y);
        this.objs.push(shadow, palm);
      }
    }

    // 牧场招牌：放在第一条竖路旁
    const mainPath = layout.paths[0];
    if (mainPath) {
      const c = tileCenter(mainPath.gx + mainPath.w + 0.4, mainPath.gy + 1.2);
      const sign = this.scene.add.image(c.x, c.y + 2, TEX.sign).setOrigin(0.5, 0.85);
      sign.setDepth(c.y);
      this.objs.push(sign);
    }

    // 未开垦地块的淡淡痕迹
    for (const p of layout.plots.slice(2)) {
      const c = tileCenter(p.gx + 0.5, p.gy + 0.5);
      const mark = this.scene.add.image(c.x, c.y, TEX.tile('soil')).setAlpha(0.13);
      mark.setDepth(c.y - 0.4);
      this.objs.push(mark);
    }

    void BUILDING_SIZE;
    void inZone;
  }

  /** 夜晚把路灯点亮：glow 更亮、范围更大 */
  setNight(k: number): void {
    const t = Math.max(0, Math.min(1, k));
    for (const g of this.glows) {
      g.img.setAlpha(g.base + t * 0.62);
      g.img.setScale(0.7 + t * 0.55);
    }
  }

  destroy(): void {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.glows = [];
    this.fences.clear();
    this.fenceSig = '';
  }
}
