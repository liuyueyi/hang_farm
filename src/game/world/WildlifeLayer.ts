import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { actorPoint } from './IsoGrid';
import { WILD_ANIMALS } from '../../data/animals';
import { mulberry32 } from '../art/pixel';
import type { WildId } from '../../core/types';
import type { RegionSpec } from '../../data/layout';

interface WildlifeView {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  name: string;
  gx: number;
  gy: number;
  tx: number;
  ty: number;
  speed: number;
  wait: number;
  seed: number;
  home: RegionSpec;
}

/**
 * 森林野生动物层：纯装饰性的狐狸/鹿/野猪/野兔/松鸡。
 * 它们只在森林主题区域（forest region）内游走，不参与经济与存档。
 */
export class WildlifeLayer {
  private views: WildlifeView[] = [];

  constructor(
    private scene: Phaser.Scene,
    regions: RegionSpec[],
    gridW: number,
    gridH: number
  ) {
    const forests = regions.filter((r) => r.kind === 'forest');
    if (!forests.length) return;
    const rnd = mulberry32(4242 + forests.length * 31);

    // 每种动物放置 2~3 只，散布在森林区域里
    for (const def of WILD_ANIMALS) {
      const count = 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < count; i++) {
        const home = forests[Math.floor(rnd() * forests.length)];
        const angle = rnd() * Math.PI * 2;
        const radius = Math.sqrt(rnd()) * 0.72;
        const gx = Phaser.Math.Clamp(home.gx + Math.cos(angle) * home.rx * radius, 0.5, gridW - 0.5);
        const gy = Phaser.Math.Clamp(home.gy + Math.sin(angle) * home.ry * radius, 0.5, gridH - 0.5);
        this.add(def.id, def.name, gx, gy, home, rnd());
      }
    }
  }

  private add(
    id: WildId,
    name: string,
    gx: number,
    gy: number,
    home: RegionSpec,
    seed: number
  ): void {
    const { x, y } = actorPoint(gx, gy);
    const shadow = this.scene.add.image(x, y, TEX.shadow).setAlpha(0.32).setScale(0.85, 0.7);
    shadow.setDepth(y - 0.1);
    const sprite = this.scene.add.image(x, y, TEX.wild(id));
    sprite.setOrigin(0.5, 0.9).setDepth(y).setScale(0.92);
    sprite.setInteractive({ useHandCursor: true });
    sprite.setData('hit', { kind: 'wild', id: this.views.length });
    const view: WildlifeView = {
      sprite,
      shadow,
      name,
      gx,
      gy,
      tx: gx,
      ty: gy,
      speed: 0.22 + seed * 0.18,
      wait: seed * 2,
      seed: seed * 6.28,
      home
    };
    this.views.push(view);
    this.pickTarget(view, seed);
  }

  private pickTarget(v: WildlifeView, seed: number): void {
    const rnd = mulberry32(Math.floor((seed + v.gx * 31 + v.gy * 17) * 1000) & 0xffff);
    const angle = rnd() * Math.PI * 2;
    const radius = Math.sqrt(rnd()) * 0.78;
    v.tx = Phaser.Math.Clamp(v.home.gx + Math.cos(angle) * v.home.rx * radius, 0.5, 0.5 + v.home.rx * 2);
    v.ty = Phaser.Math.Clamp(v.home.gy + Math.sin(angle) * v.home.ry * radius, 0.5, 0.5 + v.home.ry * 2);
    v.wait = 1.2 + rnd() * 3;
  }

  update(time: number, dt: number): void {
    for (const v of this.views) {
      if (v.wait > 0) {
        v.wait -= dt;
      } else {
        const dx = v.tx - v.gx;
        const dy = v.ty - v.gy;
        const dist = Math.hypot(dx, dy);
        const step = v.speed * dt;
        if (dist <= step || dist < 0.05) {
          v.gx = v.tx;
          v.gy = v.ty;
          this.pickTarget(v, v.seed + time * 0.0001);
        } else {
          v.gx += (dx / dist) * step;
          v.gy += (dy / dist) * step;
        }
        if (Math.abs(dx) > 0.01) v.sprite.setFlipX(dx < 0);
      }
      const bounce = Math.sin(time * 0.005 + v.seed) * 0.7;
      const { x, y } = actorPoint(v.gx, v.gy);
      v.sprite.setPosition(x, y + bounce);
      v.sprite.setDepth(y);
      v.shadow.setPosition(x, y + 1);
      v.shadow.setDepth(y - 0.1);
    }
  }

  /** 抚摸野生动物时的反馈 */
  greet(id: number): string | null {
    const v = this.views[id];
    if (!v) return null;
    this.scene.tweens.add({ targets: v.sprite, scaleX: 1.06, scaleY: 0.92, duration: 100, yoyo: true });
    return v.name;
  }

  destroy(): void {
    for (const v of this.views) {
      v.sprite.destroy();
      v.shadow.destroy();
    }
    this.views = [];
  }
}
