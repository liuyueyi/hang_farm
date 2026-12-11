import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { WEATHERS } from '../../data/weather';
import type { WeatherId } from '../../core/types';

/** 天气表现：雨丝 / 星光 / 落叶 + 全局色罩 */
export class WeatherFx {
  private rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private stars: Phaser.GameObjects.Particles.ParticleEmitter;
  private leaves: Phaser.GameObjects.Particles.ParticleEmitter;
  private veil: Phaser.GameObjects.Rectangle;
  private current: WeatherId = 'sunny';

  constructor(private scene: Phaser.Scene) {
    const { width, height } = scene.scale;

    this.rain = scene.add
      .particles(0, 0, TEX.rain, {
        x: { min: -200, max: 3000 },
        y: -20,
        lifespan: 1500,
        speedX: { min: -90, max: -50 },
        speedY: { min: 520, max: 660 },
        quantity: 3,
        frequency: 26,
        scale: { min: 0.8, max: 1.4 },
        alpha: { start: 0.85, end: 0.35 },
        emitting: false
      })
      .setScrollFactor(0)
      .setDepth(9200);

    this.stars = scene.add
      .particles(0, 0, TEX.star, {
        x: { min: -200, max: 3000 },
        y: { min: 0, max: height },
        lifespan: 2200,
        speedX: { min: -10, max: 10 },
        speedY: { min: -16, max: -4 },
        scale: { start: 0.3, end: 1.1 },
        alpha: { start: 0.9, end: 0 },
        quantity: 1,
        frequency: 220,
        emitting: false
      })
      .setScrollFactor(0)
      .setDepth(9200)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.leaves = scene.add
      .particles(0, 0, TEX.leaf, {
        x: { min: -30, max: width },
        y: -20,
        lifespan: 4200,
        speedX: { min: 30, max: 80 },
        speedY: { min: 60, max: 110 },
        rotate: { start: 0, end: 360 },
        quantity: 1,
        frequency: 420,
        alpha: { start: 0.9, end: 0.5 },
        emitting: false
      })
      .setScrollFactor(0)
      .setDepth(9100);

    this.veil = scene.add
      .rectangle(0, 0, width, height, 0xffffff, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(8900);

    scene.scale.on('resize', (size: Phaser.Structs.Size) => {
      this.veil.setSize(size.width, size.height);
    });
  }

  setWeather(id: WeatherId): void {
    if (id === this.current) return;
    this.current = id;
    this.rain.stop();
    this.stars.stop();
    this.leaves.stop();

    if (id === 'rainy') this.rain.start();
    if (id === 'starlight') this.stars.start();
    if (id === 'harvest') this.leaves.start();

    const def = WEATHERS[id];
    this.veil.setFillStyle(def.tint, def.tintAlpha * 0.55);
  }

  /** 与 DayNight 同理：补偿相机缩放，保证色罩铺满屏幕 */
  sync(cam: Phaser.Cameras.Scene2D.Camera): void {
    const z = cam.zoom || 1;
    const w = cam.width / z;
    const h = cam.height / z;
    this.veil.setPosition((cam.width - w) / 2, (cam.height - h) / 2).setSize(w, h);
  }

  destroy(): void {
    this.rain.destroy();
    this.stars.destroy();
    this.leaves.destroy();
    this.veil.destroy();
  }
}
