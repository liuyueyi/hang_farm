import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { actorPoint } from './IsoGrid';
import type { GameState } from '../../core/types';

interface WorkerView {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  carry: Phaser.GameObjects.Text;
  lastX: number;
  frame: number;
  animTimer: number;
}

const RAW_ICON: Record<string, string> = {
  wheat: '🌾',
  corn: '🌽',
  pumpkin: '🎃',
  starwheat: '✨',
  moonberry: '🫐',
  egg: '🥚',
  wool: '🧶',
  milk: '🥛',
  honey: '🍯'
};

/** 工人层：两帧行走动画 + 背负物图标 */
export class WorkerLayer {
  private views = new Map<number, WorkerView>();

  constructor(
    private scene: Phaser.Scene,
    private state: GameState
  ) {}

  private ensure(id: number): void {
    if (this.views.has(id)) return;
    const w = this.state.workers[id];
    if (!w) return;
    const { x, y } = actorPoint(w.gx, w.gy);

    const shadow = this.scene.add.image(x, y, TEX.shadow).setAlpha(0.4).setScale(0.85);
    shadow.setDepth(y - 0.1);
    const sprite = this.scene.add.image(x, y, TEX.worker(0));
    sprite.setOrigin(0.5, 0.9);
    sprite.setDepth(y);
    const carry = this.scene.add
      .text(x, y - 30, '', { fontSize: '11px', fontFamily: '"Segoe UI Emoji", sans-serif' })
      .setOrigin(0.5)
      .setDepth(y + 1);

    this.views.set(id, { sprite, shadow, carry, lastX: x, frame: 0, animTimer: 0 });
  }

  update(dt: number, time: number): void {
    for (let i = 0; i < this.state.workers.length; i++) {
      this.ensure(i);
      const w = this.state.workers[i];
      const v = this.views.get(i);
      if (!w || !v) continue;
      const { x, y } = actorPoint(w.gx, w.gy);
      const moving = Math.abs(x - v.lastX) > 0.15;
      v.lastX = x;

      const bob = moving ? Math.abs(Math.sin(time * 0.012)) * -1.5 : Math.sin(time * 0.003) * 0.6;
      v.sprite.setPosition(x, y + bob);
      v.sprite.setDepth(y);
      v.shadow.setPosition(x, y + 1);
      v.shadow.setDepth(y - 0.1);

      if (moving) {
        v.animTimer += dt;
        if (v.animTimer > 0.16) {
          v.animTimer = 0;
          v.frame = v.frame ? 0 : 1;
          v.sprite.setTexture(TEX.worker(v.frame));
        }
      } else if (v.frame !== 0) {
        v.frame = 0;
        v.sprite.setTexture(TEX.worker(0));
      }

      if (w.carry) {
        v.carry.setText(`${RAW_ICON[w.carry.id] ?? '📦'}${w.carry.qty}`);
        v.carry.setPosition(x, y - 30 + bob);
        v.carry.setDepth(y + 1);
      } else if (v.carry.text !== '') {
        v.carry.setText('');
      }
    }
  }

  destroy(): void {
    for (const v of this.views.values()) {
      v.sprite.destroy();
      v.shadow.destroy();
      v.carry.destroy();
    }
    this.views.clear();
  }
}
