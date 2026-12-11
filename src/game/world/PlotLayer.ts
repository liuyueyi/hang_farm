import Phaser from 'phaser';
import type { MapLayout } from '../../data/layout';
import { CROPS } from '../../data/crops';
import { TEX } from '../art/textures';
import { tileCenter } from './IsoGrid';
import type { GameState } from '../../core/types';

/** 农田层：土壤 + 作物 + 成熟光效 + 生长条 */
export class PlotLayer {
  private soils = new Map<number, Phaser.GameObjects.Image>();
  private crops = new Map<number, Phaser.GameObjects.Image>();
  private glows = new Map<number, Phaser.GameObjects.Image>();
  private bars = new Map<number, { bg: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle }>();

  constructor(
    private scene: Phaser.Scene,
    private state: GameState,
    private layout: MapLayout
  ) {}

  private ensure(id: number): void {
    if (this.soils.has(id)) return;
    const slot = this.layout.plots[id];
    if (!slot) return;
    const c = tileCenter(slot.gx, slot.gy);

    const soil = this.scene.add.image(c.x, c.y, TEX.tile('soil'));
    soil.setDepth(c.y - 0.3);
    soil.setInteractive({ useHandCursor: true });
    soil.setData('hit', { kind: 'plot', id });

    const glow = this.scene.add
      .image(c.x, c.y - 10, TEX.glow)
      .setScale(0.85)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    glow.setDepth(c.y + 0.5);

    const crop = this.scene.add.image(c.x, c.y + 7, TEX.crop('wheat', 1));
    crop.setOrigin(0.5, 0.9);
    crop.setDepth(c.y + 1);

    const bg = this.scene.add.rectangle(c.x, c.y - 27, 26, 4, 0x2b1d12, 0.75);
    bg.setDepth(c.y + 3);
    const fill = this.scene.add.rectangle(c.x - 12, c.y - 27, 0, 2, 0x9ee06f);
    fill.setOrigin(0, 0.5).setDepth(c.y + 3.1);

    this.soils.set(id, soil);
    this.crops.set(id, crop);
    this.glows.set(id, glow);
    this.bars.set(id, { bg, fill });
  }

  update(time: number): void {
    for (let i = 0; i < this.state.plots.length; i++) {
      this.ensure(i);
      const p = this.state.plots[i];
      const slot = this.layout.plots[i];
      if (!slot) continue;
      const c = tileCenter(slot.gx, slot.gy);
      const crop = this.crops.get(i);
      const glow = this.glows.get(i);
      const bar = this.bars.get(i);
      if (!crop || !glow || !bar) continue;

      if (!p.crop) {
        crop.setVisible(false);
        glow.setAlpha(0);
        bar.bg.setVisible(false);
        bar.fill.setVisible(false);
        continue;
      }

      crop.setVisible(true);
      const stage = p.stage <= 0 ? 1 : p.stage;
      const key = TEX.crop(p.crop, Math.min(3, stage));
      if (crop.texture.key !== key) crop.setTexture(key);

      const ripe = p.stage === 3;
      if (ripe) {
        const pulse = 0.32 + Math.sin(time * 0.005 + i) * 0.16;
        glow.setAlpha(pulse);
        crop.setY(c.y + 7 + Math.sin(time * 0.004 + i * 1.3) * 1.2);
      } else {
        glow.setAlpha(0);
        crop.setY(c.y + 7);
      }

      const showBar = !ripe && p.progress > 0.02;
      bar.bg.setVisible(showBar);
      bar.fill.setVisible(showBar);
      if (showBar) {
        bar.fill.width = 24 * Math.min(1, p.progress);
        bar.fill.setFillStyle(p.progress > 0.5 ? 0xffd166 : 0x9ee06f);
      }
    }
  }

  /** 点击时的弹跳反馈 */
  bounce(id: number): void {
    const crop = this.crops.get(id);
    if (!crop) return;
    this.scene.tweens.add({ targets: crop, scaleY: 1.18, scaleX: 0.92, duration: 90, yoyo: true });
  }

  cropLabel(id: number): string {
    const p = this.state.plots[id];
    if (!p?.crop) return '空地';
    return CROPS[p.crop].name;
  }

  destroy(): void {
    for (const m of [this.soils, this.crops, this.glows] as Array<Map<number, Phaser.GameObjects.Image>>) {
      for (const o of m.values()) o.destroy();
      m.clear();
    }
    for (const b of this.bars.values()) {
      b.bg.destroy();
      b.fill.destroy();
    }
    this.bars.clear();
  }
}
