import Phaser from 'phaser';
import { BUILDINGS } from '../../data/buildings';
import { BUILDING_SIZE, type MapLayout } from '../../data/layout';
import { TEX, BUILDING_ANCHOR } from '../art/textures';
import { isoX, isoY, tileCenter } from './IsoGrid';
import type { BuildingId, GameState } from '../../core/types';

interface BuildingView {
  sprite: Phaser.GameObjects.Image;
  barBg: Phaser.GameObjects.Rectangle;
  barFill: Phaser.GameObjects.Rectangle;
  level: Phaser.GameObjects.Text;
}

export class BuildingLayer {
  private views = new Map<BuildingId, BuildingView>();
  private ghosts = new Map<BuildingId, Phaser.GameObjects.Container>();

  constructor(
    private scene: Phaser.Scene,
    private state: GameState,
    private layout: MapLayout
  ) {
    this.buildGhosts();
  }

  private buildGhosts(): void {
    for (const id of Object.keys(this.layout.buildingSlots) as BuildingId[]) {
      const slot = this.layout.buildingSlots[id];
      if (!slot) continue;
      const c = tileCenter(slot.gx + BUILDING_SIZE.w / 2, slot.gy + BUILDING_SIZE.h / 2);

      // 等轴测空地轮廓（虚线感由低透明度描边实现）
      const g = this.scene.add.graphics();
      g.fillStyle(0xfff4d6, 0.22);
      g.lineStyle(2, 0x6b4a2c, 0.72);
      g.beginPath();
      g.moveTo(c.x, c.y - 32);
      g.lineTo(c.x + 62, c.y);
      g.lineTo(c.x, c.y + 32);
      g.lineTo(c.x - 62, c.y);
      g.closePath();
      g.fillPath();
      g.strokePath();

      const plus = this.scene.add
        .text(c.x, c.y - 3, BUILDINGS[id].icon, {
          fontSize: '15px',
          fontFamily: '"Segoe UI Emoji", sans-serif'
        })
        .setOrigin(0.5)
        .setAlpha(0.52);

      const name = this.scene.add
        .text(c.x, c.y + 14, BUILDINGS[id].name, {
          fontSize: '9px',
          fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
          color: '#f3e3c0',
          stroke: '#2b1d12',
          strokeThickness: 3
        })
        .setOrigin(0.5)
        .setAlpha(0.58);

      const container = this.scene.add.container(0, 0, [g, plus, name]);
      container.setDepth(c.y - 0.5);
      this.ghosts.set(id, container);
    }
  }

  private ensure(id: BuildingId): void {
    if (this.views.has(id)) return;
    const def = BUILDINGS[id];
    const slot = this.layout.buildingSlots[id];
    const anchor = BUILDING_ANCHOR[id];
    if (!slot || !anchor) return;

    const fx = slot.gx + BUILDING_SIZE.w;
    const fy = slot.gy + BUILDING_SIZE.h;
    const x = isoX(fx, fy);
    const y = isoY(fx, fy);

    const sprite = this.scene.add.image(x, y, TEX.building(id));
    sprite.setOrigin(anchor.ox / anchor.w, anchor.oy / anchor.h);
    sprite.setDepth(y);
    sprite.setInteractive({ useHandCursor: true });
    sprite.setData('hit', { kind: 'building', id });

    const barBg = this.scene.add.rectangle(x, y - 92, 44, 6, 0x2b1d12, 0.8);
    barBg.setDepth(y + 0.6);
    const barFill = this.scene.add.rectangle(x - 21, y - 92, 0, 4, 0xffd166);
    barFill.setOrigin(0, 0.5).setDepth(y + 0.7);

    const level = this.scene.add
      .text(x, y - 104, '', {
        fontSize: '11px',
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        color: '#fff4d6',
        stroke: '#2b1d12',
        strokeThickness: 3,
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(y + 0.8);

    this.views.set(id, { sprite, barBg, barFill, level });
    this.ghosts.get(id)?.setVisible(false);
  }

  update(time: number): void {
    for (const b of this.state.buildings) {
      this.ensure(b.id);
      const v = this.views.get(b.id);
      if (!v) continue;
      const def = BUILDINGS[b.id];
      const busy = def.inputs.every((i) => (b.buffers[i.id] ?? 0) >= i.qty);
      v.barBg.setVisible(busy);
      v.barFill.setVisible(busy);
      if (busy) {
        v.barFill.width = 42 * Math.min(1, b.progress);
      }
      v.level.setText(`Lv.${b.level}`);
      // 刚产出时轻轻弹一下
      const since = Date.now() - b.lastOutputAt;
      if (since < 220) {
        const k = 1 + (1 - since / 220) * 0.05;
        v.sprite.setScale(k);
      } else if (v.sprite.scaleX !== 1) {
        v.sprite.setScale(1);
      }
      void time;
    }
  }

  destroy(): void {
    for (const v of this.views.values()) {
      v.sprite.destroy();
      v.barBg.destroy();
      v.barFill.destroy();
      v.level.destroy();
    }
    this.views.clear();
    for (const g of this.ghosts.values()) g.destroy();
    this.ghosts.clear();
  }
}
