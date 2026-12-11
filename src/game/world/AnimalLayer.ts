import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { actorPoint } from './IsoGrid';
import type { GameState } from '../../core/types';

interface AnimalView {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  bobSeed: number;
}

/** 牲畜层：位置跟随模拟状态，带轻微呼吸与朝向翻转 */
export class AnimalLayer {
  private views = new Map<number, AnimalView>();
  private petCooldown = new Map<number, number>();

  constructor(
    private scene: Phaser.Scene,
    private state: GameState
  ) {}

  private ensure(id: number): void {
    if (this.views.has(id)) return;
    const a = this.state.animals[id];
    if (!a) return;
    const { x, y } = actorPoint(a.gx, a.gy);

    const shadow = this.scene.add.image(x, y, TEX.shadow).setAlpha(0.42);
    shadow.setDepth(y - 0.1);
    const sprite = this.scene.add.image(x, y, TEX.animal(a.type));
    sprite.setOrigin(0.5, 0.9);
    sprite.setDepth(y);
    sprite.setInteractive({ useHandCursor: true });
    sprite.setData('hit', { kind: 'animal', id });

    this.views.set(id, { sprite, shadow, bobSeed: Math.random() * 6.28 });
  }

  update(time: number): void {
    for (let i = 0; i < this.state.animals.length; i++) {
      this.ensure(i);
      const a = this.state.animals[i];
      const v = this.views.get(i);
      if (!a || !v) continue;
      const { x, y } = actorPoint(a.gx, a.gy);
      const bob = Math.sin(time * 0.004 + v.bobSeed) * 0.8;
      v.sprite.setPosition(x, y + bob);
      v.sprite.setDepth(y);
      v.shadow.setPosition(x, y + 1);
      v.shadow.setDepth(y - 0.1);
      if (a.dirX > 0.02) v.sprite.setFlipX(false);
      else if (a.dirX < -0.02) v.sprite.setFlipX(true);
    }
  }

  /** 视觉上让动物跳一下（点击投喂/抚摸） */
  hop(id: number): void {
    const v = this.views.get(id);
    if (!v) return;
    this.scene.tweens.add({ targets: v.sprite, y: v.sprite.y - 6, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
  }

  destroy(): void {
    for (const v of this.views.values()) {
      v.sprite.destroy();
      v.shadow.destroy();
    }
    this.views.clear();
  }
}
