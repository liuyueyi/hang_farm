import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { isoX, isoY, tileCenter } from './IsoGrid';
import { FONT_STACK } from '../art/palette';
import { getLayout, MAX_TIER, TILE_H, TILE_W, type MapLayout } from '../../data/layout';
import { mapUpgrade } from '../../core/actions';
import { campSpot } from '../../core/gathering';
import { fmtInt } from '../../core/bignum';
import { mulberry32 } from '../art/pixel';
import type { GameState } from '../../core/types';

/**
 * 未开垦荒野：把「下一级地图新增的区域」画成一片灰绿的雾地，
 * 在牧场东南角立一块界碑 + 开荒帐篷，点击即可打开领地扩张面板。
 * 这样地图扩张在场景里就是看得见、点得到的，而不是藏在按钮后面。
 */
export class FrontierLayer {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private labelBox?: Phaser.GameObjects.Container;
  private plate?: Phaser.GameObjects.Graphics;
  private title?: Phaser.GameObjects.Text;
  private sub?: Phaser.GameObjects.Text;
  private marker?: Phaser.GameObjects.Text;
  private ready = false;
  private next: MapLayout | null = null;

  constructor(
    private scene: Phaser.Scene,
    private layout: MapLayout,
    private state: GameState
  ) {
    this.next = layout.tier >= MAX_TIER ? null : getLayout(layout.tier + 1);
    if (this.next) {
      this.drawWilderness(this.next);
      this.drawStakes();
      this.drawCamp(this.next);
    } else {
      this.drawDone();
    }
  }

  /* ---------------- 未开垦的雾地 ---------------- */

  private drawWilderness(next: MapLayout): void {
    const g = this.scene.add.graphics();
    g.setDepth(-2100);

    const HW = TILE_W / 2;
    const HH = TILE_H / 2;
    const rnd = mulberry32(9137 + next.tier * 71);
    const trees: Array<{ gx: number; gy: number }> = [];

    for (let gy = 0; gy < next.gridH; gy++) {
      for (let gx = 0; gx < next.gridW; gx++) {
        if (gx < this.layout.gridW && gy < this.layout.gridH) continue;
        const x = isoX(gx, gy);
        const y = isoY(gx, gy) + HH;
        // 底色：暗绿的荒土
        g.fillStyle(0x1d2a21, 0.72);
        g.beginPath();
        g.moveTo(x, y - HH);
        g.lineTo(x + HW, y);
        g.lineTo(x, y + HH);
        g.lineTo(x - HW, y);
        g.closePath();
        g.fillPath();
        // 内圈稍亮，做出被雾气盖住的地面
        g.fillStyle(0x2b3d2e, 0.5);
        g.beginPath();
        g.moveTo(x, y - HH + 3);
        g.lineTo(x + HW - 6, y);
        g.lineTo(x, y + HH - 3);
        g.lineTo(x - HW + 6, y);
        g.closePath();
        g.fillPath();

        if (rnd() < 0.13) trees.push({ gx, gy });
      }
    }

    // 荒地上的黑色树影，暗示这里将来是森林/原野
    for (const t of trees) {
      const c = tileCenter(t.gx + 0.5, t.gy + 0.5);
      const shadow = this.scene.add.image(c.x, c.y + 2, TEX.shadow).setScale(1.2, 1).setAlpha(0.4);
      shadow.setDepth(-2090);
      const tree = this.scene.add
        .image(c.x, c.y + 3, TEX.tree((t.gx + t.gy) % 3))
        .setOrigin(0.5, 0.9)
        .setTint(0x33463a)
        .setAlpha(0.62);
      tree.setDepth(-2080 + c.y * 0.001);
      this.objs.push(shadow, tree);
    }

    this.objs.push(g);
  }

  /* ---------------- 边界木桩 ---------------- */

  private drawStakes(): void {
    const { gridW, gridH } = this.layout;
    for (let gx = 0; gx < gridW; gx += 2) {
      this.addStake(gx + 0.5, gridH - 0.06);
    }
    for (let gy = 0; gy < gridH; gy += 2) {
      this.addStake(gridW - 0.06, gy + 0.5);
    }
  }

  private addStake(gx: number, gy: number): void {
    const c = tileCenter(gx, gy);
    const img = this.scene.add.image(c.x, c.y + 2, TEX.stake).setOrigin(0.5, 0.92);
    img.setDepth(c.y);
    img.setAlpha(0.92);
    this.objs.push(img);
  }

  /* ---------------- 开荒营地 + 界碑 ---------------- */

  private drawCamp(next: MapLayout): void {
    const { gridW, gridH } = this.layout;
    const up = mapUpgrade(this.state);
    this.ready = up.ready;

    // 帐篷：贴着边界搭在牧场这一侧的干地上
    const camp = campSpot(this.layout);
    const tentSpot = tileCenter(camp.gx, camp.gy);
    const tent = this.scene.add.image(tentSpot.x, tentSpot.y + 2, TEX.tent).setOrigin(0.5, 0.92);
    tent.setDepth(tentSpot.y);
    this.objs.push(tent);

    // 界碑：立在牧场最角上的木桩
    const signSpot = tileCenter(Math.min(gridW - 0.6, camp.gx + 1.4), Math.min(gridH - 0.6, camp.gy + 1.2));
    const post = this.scene.add.image(signSpot.x, signSpot.y + 2, TEX.stake).setOrigin(0.5, 0.92).setScale(1.15);
    post.setDepth(signSpot.y);
    this.objs.push(post);

    // 点击热区：帐篷 + 木牌整块都能点
    const zone = this.scene.add
      .zone(tentSpot.x + 18, tentSpot.y - 46, 210, 150)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    zone.setDepth(signSpot.y + 1);
    zone.setData('hit', { kind: 'frontier', id: next.tier });
    this.objs.push(zone);

    // 木牌：放进容器，随相机缩放反向缩放，保证任何缩放下都清晰可读
    const box = this.scene.add.container(tentSpot.x, tentSpot.y - 132).setDepth(9000);
    const pw = 178;
    const ph = 58;
    const g = this.scene.add.graphics();
    g.fillStyle(0x2a1c11, 0.92);
    g.fillRoundedRect(-pw / 2 - 3, -3, pw + 6, ph + 6, 8);
    g.fillStyle(0x6b4a2c, 1);
    g.fillRoundedRect(-pw / 2, 0, pw, ph, 6);
    g.lineStyle(2, 0xc9a978, 0.9);
    g.strokeRoundedRect(-pw / 2 + 2, 2, pw - 4, ph - 4, 5);

    const title = this.scene.add
      .text(0, 10, '🔒 未开垦荒野', {
        fontFamily: FONT_STACK,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe8b8'
      })
      .setOrigin(0.5, 0);
    const sub = this.scene.add
      .text(0, 29, '', {
        fontFamily: FONT_STACK,
        fontSize: '10.5px',
        color: '#d8c8a0',
        align: 'center',
        lineSpacing: 2
      })
      .setOrigin(0.5, 0);
    const marker = this.scene.add
      .text(0, -24, '⬇', {
        fontFamily: FONT_STACK,
        fontSize: '18px',
        color: '#ffd166',
        stroke: '#2b1d12',
        strokeThickness: 3
      })
      .setOrigin(0.5);

    box.add([g, title, sub, marker]);
    this.labelBox = box;
    this.plate = g;
    this.title = title;
    this.sub = sub;
    this.marker = marker;
    this.objs.push(box);

    this.refreshLabel(next);
  }

  private drawDone(): void {
    const { gridW, gridH } = this.layout;
    const c = tileCenter(gridW - 1.2, gridH - 1.2);
    const t = this.scene.add
      .text(c.x, c.y - 60, '🌍 全境已开垦', {
        fontFamily: FONT_STACK,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#b6f08a',
        stroke: '#2b1d12',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(9000);
    this.objs.push(t);
  }

  private refreshLabel(next: MapLayout): void {
    if (!this.sub || !this.title) return;
    const up = mapUpgrade(this.state);
    const price = up.price;
    this.title.setText(this.ready ? `🚩 ${next.name} · 待开垦` : `🔒 ${next.name}`);
    this.title.setColor(this.ready ? '#ffe066' : '#ffe8b8');
    this.sub.setText(
      this.ready
        ? `花费 ${fmtInt(price)} 金 · 点击开垦`
        : `累计 ${fmtInt(next.unlockEarned)} 金解锁\n花费 ${fmtInt(price)} 金`
    );
  }

  /** 每帧调用：让界碑在「可开垦」时呼吸发光 */
  tick(time: number): void {
    const up = mapUpgrade(this.state);
    if (up.ready !== this.ready) {
      this.ready = up.ready;
      if (this.next) this.refreshLabel(this.next);
      if (this.marker) this.marker.setText(up.ready ? '⬇' : '⬇');
    }
    // 反向缩放：无论相机拉多远，木牌都保持接近固定的屏幕尺寸
    const zoom = this.scene.cameras.main.zoom || 1;
    const inv = Phaser.Math.Clamp(1 / zoom, 0.55, 3.4);
    if (this.labelBox) this.labelBox.setScale(inv);
    if (this.marker) {
      const k = 0.5 + 0.5 * Math.sin(time * 0.005);
      this.marker.setY(-24 - (this.ready ? 4 : 1) * k);
      this.marker.setAlpha(this.ready ? 0.85 + k * 0.15 : 0.4 + k * 0.25);
      this.marker.setColor(this.ready ? '#8ef06a' : '#ffd166');
    }
    if (this.plate && this.ready) {
      this.plate.setAlpha(0.86 + 0.14 * Math.sin(time * 0.004));
    }
  }

  destroy(): void {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.labelBox = undefined;
    this.plate = undefined;
    this.title = undefined;
    this.sub = undefined;
    this.marker = undefined;
  }
}
