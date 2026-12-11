import Phaser from 'phaser';

interface Key {
  t: number;
  c: number;
  a: number;
}

const DAY_LEN = 300; // 一个游戏日 5 分钟

/**
 * 昼夜关键帧：黄昏暖橙 → 白昼无色 → 夕照 → 入夜靛蓝 → 深夜近黑蓝 → 黎明回暖
 * 深夜用偏紫的深靛蓝（0x0e1a3c）而不是纯黑，保留草地/木头的色彩倾向，
 * 否则整屏会灰掉，像素细节全失。
 */
const KEYS: Key[] = [
  { t: 0.0, c: 0xffb070, a: 0.16 },
  { t: 0.1, c: 0xfff2dc, a: 0.02 },
  { t: 0.5, c: 0xffffff, a: 0.0 },
  { t: 0.66, c: 0xff7a3a, a: 0.2 },
  { t: 0.76, c: 0x2a3a72, a: 0.42 },
  { t: 0.9, c: 0x0e1a3c, a: 0.56 },
  { t: 1.0, c: 0xffb070, a: 0.16 }
];

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * t) << 16) |
    (Math.round(ag + (bg - ag) * t) << 8) |
    Math.round(ab + (bb - ab) * t)
  );
}

/** 昼夜循环：整屏色罩 + 星空 + 月亮，夜晚偏冷蓝、黄昏偏暖橙 */
export class DayNight {
  private veil: Phaser.GameObjects.Rectangle;
  private starLayer: Phaser.GameObjects.Container;
  private moon: Phaser.GameObjects.Container;
  private nightAlpha = 0;

  constructor(private scene: Phaser.Scene) {
    this.veil = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0xffffff, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(8800);

    this.starLayer = scene.add.container(0, 0).setScrollFactor(0).setDepth(8850);
    this.buildStars(scene.scale.width, scene.scale.height);

    // 月亮：两个圆叠出弯月，夜里缓慢升起
    this.moon = scene.add.container(0, 0).setScrollFactor(0).setDepth(8855);
    const disc = scene.add.circle(0, 0, 20, 0xfff6d8, 1);
    const bite = scene.add.circle(8, -5, 17, 0x0e1a3c, 1);
    const halo = scene.add.circle(0, 0, 34, 0xfff0b8, 0.12);
    this.moon.add([halo, disc, bite]);
    this.moon.setAlpha(0);

    scene.scale.on('resize', (size: Phaser.Structs.Size) => {
      this.veil.setSize(size.width, size.height);
      this.starLayer.removeAll(true);
      this.buildStars(size.width, size.height);
    });
  }

  private buildStars(w: number, h: number): void {
    const rnd = (i: number) => (((Math.sin(i * 127.1) * 43758.5453) % 1) + 1) % 1;
    const count = Math.round((w * h) / 12000);
    for (let i = 0; i < count; i++) {
      const x = rnd(i) * w;
      const y = rnd(i + 99) * h * 0.62;
      const size = rnd(i + 31) > 0.82 ? 3 : 2;
      const tint = rnd(i + 53) > 0.7 ? 0xcfe4ff : 0xfff3c0;
      const dot = this.scene.add.rectangle(x, y, size, size, tint, 1);
      dot.setData('phase', rnd(i + 7) * 6.28);
      this.starLayer.add(dot);
    }
    this.starLayer.setAlpha(0);
  }

  /** 覆盖层是 scrollFactor(0)，但仍会被相机缩放，需要按 zoom 反算尺寸与位置 */
  sync(cam: Phaser.Cameras.Scene2D.Camera): void {
    const z = cam.zoom || 1;
    const w = cam.width / z;
    const h = cam.height / z;
    const x = (cam.width - w) / 2;
    const y = (cam.height - h) / 2;
    this.veil.setPosition(x, y).setSize(w, h);
    this.starLayer.setScale(1 / z).setPosition(x, y);
    this.moon.setScale(1 / z).setPosition(x + w * 0.44, y + h * 0.08);
  }

  update(time: number, playTime: number): void {
    const t = (playTime % DAY_LEN) / DAY_LEN;
    let a = KEYS[0];
    let b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (t >= KEYS[i].t && t <= KEYS[i + 1].t) {
        a = KEYS[i];
        b = KEYS[i + 1];
        break;
      }
    }
    const k = (t - a.t) / Math.max(0.0001, b.t - a.t);
    const color = lerpColor(a.c, b.c, k);
    const alpha = a.a + (b.a - a.a) * k;
    this.veil.setFillStyle(color, 1);
    this.veil.setAlpha(alpha);

    // 星星只在深夜出现
    const night = Math.max(0, Math.min(1, (alpha - 0.2) / 0.2));
    this.nightAlpha = night;
    this.starLayer.setAlpha(night * 0.95);
    this.moon.setAlpha(night * 0.9);
    if (night > 0.05) {
      for (const child of this.starLayer.list) {
        const dot = child as Phaser.GameObjects.Rectangle;
        const phase = (dot.getData('phase') as number) ?? 0;
        dot.setAlpha(0.4 + Math.abs(Math.sin(time * 0.0012 + phase)) * 0.6);
      }
    }
  }

  /** 0 = 白昼，1 = 深夜 */
  get darkness(): number {
    return this.nightAlpha;
  }

  get isNight(): boolean {
    return this.nightAlpha > 0.4;
  }

  destroy(): void {
    this.veil.destroy();
    this.starLayer.destroy(true);
    this.moon.destroy(true);
  }
}
