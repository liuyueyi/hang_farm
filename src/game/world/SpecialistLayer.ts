import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { actorPoint } from './IsoGrid';
import { specialistSpot } from '../../core/gathering';
import { SPECIALISTS } from '../../data/specialists';
import type { MapLayout } from '../../data/layout';
import type { GameState, SpecialistId } from '../../core/types';

interface SpecView {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  baseX: number;
  baseY: number;
  frame: number;
  animTimer: number;
  seed: number;
  lastProgress: number;
  level: number;
}

const ORDER: SpecialistId[] = ['pioneer', 'fisher', 'miner', 'hunter'];

/**
 * 专职精灵层：开荒/渔夫/矿工/猎人常驻在各自据点，
 * 头顶有一条采集进度条，点击可以打开精灵面板。
 */
export class SpecialistLayer {
  private views = new Map<SpecialistId, SpecView>();

  constructor(
    private scene: Phaser.Scene,
    private state: GameState,
    private layout: MapLayout
  ) {}

  private ensure(id: SpecialistId): void {
    const lv = this.state.specialists[id]?.level ?? 0;
    const view = this.views.get(id);

    if (lv <= 0) {
      if (view) this.drop(id);
      return;
    }
    if (view && view.level === lv) return;
    if (view) this.drop(id);

    const spot = specialistSpot(this.layout, id);
    const { x, y } = actorPoint(spot.gx, spot.gy);

    const shadow = this.scene.add.image(x, y, TEX.shadow).setAlpha(0.34).setScale(0.8, 0.62);
    shadow.setDepth(y - 0.1);
    const sprite = this.scene.add.image(x, y, TEX.specialist(id, 0));
    sprite.setOrigin(0.5, 0.9).setDepth(y);
    sprite.setInteractive({ useHandCursor: true });
    sprite.setData('hit', { kind: 'specialist', id });
    sprite.setData('label', `${SPECIALISTS[id].name} Lv.${lv}`);

    const bar = this.scene.add.graphics();
    bar.setDepth(y + 0.5);

    this.views.set(id, {
      sprite,
      shadow,
      bar,
      baseX: x,
      baseY: y,
      frame: 0,
      animTimer: 0,
      seed: id.length * 1.7 + spot.gx,
      lastProgress: -1,
      level: lv
    });
  }

  private drop(id: SpecialistId): void {
    const v = this.views.get(id);
    if (!v) return;
    v.sprite.destroy();
    v.shadow.destroy();
    v.bar.destroy();
    this.views.delete(id);
  }

  update(dt: number, time: number): void {
    for (const id of ORDER) {
      this.ensure(id);
      const v = this.views.get(id);
      if (!v) continue;
      const rec = this.state.specialists[id];
      if (!rec) continue;

      // 原地小幅踱步（半径很小，避免走进水里）
      const wobble = Math.sin(time * 0.0011 + v.seed) * 0.26;
      const wobble2 = Math.cos(time * 0.0009 + v.seed * 1.7) * 0.18;
      const { x, y } = actorPoint(
        specialistSpot(this.layout, id).gx + wobble,
        specialistSpot(this.layout, id).gy + wobble2
      );

      const bob = Math.sin(time * 0.0032 + v.seed) * 0.8;
      v.sprite.setPosition(x, y + bob);
      v.sprite.setDepth(y);
      v.shadow.setPosition(x, y + 1);
      v.shadow.setDepth(y - 0.1);
      v.sprite.setFlipX(wobble < -0.02);

      // 采集进度越快，换帧越勤，看起来在忙
      v.animTimer += dt * (0.6 + rec.progress);
      if (v.animTimer > 0.24) {
        v.animTimer = 0;
        v.frame = v.frame ? 0 : 1;
        v.sprite.setTexture(TEX.specialist(id, v.frame));
      }

      // 完成一次采集时轻轻跳一下
      if (rec.progress < v.lastProgress - 0.2) {
        this.scene.tweens.add({
          targets: v.sprite,
          scaleX: 1.08,
          scaleY: 0.94,
          duration: 90,
          yoyo: true,
          ease: 'Quad.easeOut'
        });
      }
      v.lastProgress = rec.progress;

      // 头顶进度条
      const bw = 18;
      const bx = x - bw / 2;
      const by = y - 40;
      v.bar.clear();
      v.bar.fillStyle(0x1a1208, 0.72);
      v.bar.fillRoundedRect(bx - 1, by - 1, bw + 2, 5, 2);
      v.bar.fillStyle(0x6fbf4a, 0.95);
      v.bar.fillRoundedRect(bx, by, Math.max(1, bw * Math.min(1, rec.progress)), 3, 1.5);
      v.bar.setDepth(y + 0.5);
    }
  }

  destroy(): void {
    for (const id of [...this.views.keys()]) this.drop(id);
    this.views.clear();
  }
}
