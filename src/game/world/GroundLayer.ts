import Phaser from 'phaser';
import { TILE_H, TILE_W, type MapLayout } from '../../data/layout';
import { buildTerrain, type TerrainGrid } from '../../core/terrain';
import { TEX } from '../art/textures';
import { isoX, isoY, tileCenter } from './IsoGrid';

/** 地面层：静态等轴测瓦片 + 悬空岛底座 */
export class GroundLayer {
  private tiles: Phaser.GameObjects.Image[] = [];
  private base?: Phaser.GameObjects.Graphics;
  readonly terrain: TerrainGrid;

  constructor(
    private scene: Phaser.Scene,
    layout: MapLayout
  ) {
    this.terrain = buildTerrain(layout);
    this.buildBase(layout);
    this.build(layout);
  }

  /** 地图整体下沉的两层土壤，让牧场像一块悬浮的小岛 */
  private buildBase(layout: MapLayout): void {
    const { gridW, gridH } = layout;
    const corners = [
      [isoX(0, 0), isoY(0, 0)],
      [isoX(gridW, 0), isoY(gridW, 0)],
      [isoX(gridW, gridH), isoY(gridW, gridH)],
      [isoX(0, gridH), isoY(0, gridH)]
    ] as const;

    const g = this.scene.add.graphics();
    g.setDepth(-2000);
    const layers: Array<[number, number]> = [
      [22, 0x3a2717],
      [13, 0x6b4a2c],
      [5, 0x8a5f38]
    ];
    for (const [offset, color] of layers) {
      g.fillStyle(color, 1);
      g.beginPath();
      corners.forEach(([x, y], i) => {
        if (i === 0) g.moveTo(x, y + offset);
        else g.lineTo(x, y + offset);
      });
      g.closePath();
      g.fillPath();
    }

    // 岛的顶面描边，强化"悬浮"轮廓
    g.lineStyle(2, 0x2b1d12, 0.5);
    g.beginPath();
    corners.forEach(([x, y], i) => {
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.closePath();
    g.strokePath();

    this.base = g;
  }

  private build(layout: MapLayout): void {
    const { gridW, gridH } = layout;
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const kind = this.terrain.kinds[gy][gx];
        const { x, y } = tileCenter(gx, gy);
        const img = this.scene.add.image(x, y, TEX.tile(kind));
        img.setDepth(y - 0.5);
        this.tiles.push(img);

        // 草地边缘随机加深，避免大面积色块死板
        if (kind === 'grass' && (gx * 7 + gy * 13) % 11 === 0) {
          img.setTint(0xf0f6e8);
        }
        // 水面深浅交错
        if (kind === 'water' && (gx * 5 + gy * 11) % 7 === 0) {
          img.setTint(0xdff0ff);
        }
      }
    }
  }

  /** 雨天/夜晚的轻微压暗（叠在地面层，不逐帧改 tint） */
  setAmbient(color: number, alpha: number): void {
    for (const t of this.tiles) {
      if (alpha <= 0.001) {
        t.clearTint();
      } else {
        t.setTint(color);
        t.setAlpha(1 - alpha * 0.35);
      }
    }
  }

  /** 岛的屏幕包围盒（供小地图 / 装饰散布使用） */
  islandRect(): { x0: number; y0: number; x1: number; y1: number } {
    void TILE_W;
    void TILE_H;
    const g = { w: this.terrain.w, h: this.terrain.h };
    return {
      x0: isoX(0, g.h),
      y0: isoY(0, 0),
      x1: isoX(g.w, 0),
      y1: isoY(g.w, g.h)
    };
  }

  destroy(): void {
    for (const t of this.tiles) t.destroy();
    this.tiles = [];
    this.base?.destroy();
  }
}
