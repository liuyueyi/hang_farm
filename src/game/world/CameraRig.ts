import Phaser from 'phaser';
import { TILE_H, TILE_W } from '../../data/layout';
import { gridSize, worldBounds, worldCenter } from './IsoGrid';

/** 相机控制：拖拽平移 + 滚轮缩放（以指针为中心） */
export class CameraRig {
  private dragging = false;
  private dragged = false;
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;

  constructor(private scene: Phaser.Scene) {
    const cam = scene.cameras.main;
    this.applyBounds();
    this.center();
    cam.setZoom(this.fitZoom());

    scene.scale.on('resize', () => {
      cam.setZoom(this.fitZoom());
    });

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragging = true;
      this.dragged = false;
      this.startX = p.x;
      this.startY = p.y;
      this.lastX = p.x;
      this.lastY = p.y;
    });

    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dx = p.x - this.lastX;
      const dy = p.y - this.lastY;
      this.lastX = p.x;
      this.lastY = p.y;
      if (Math.hypot(p.x - this.startX, p.y - this.startY) > 8) this.dragged = true;
      if (this.dragged) {
        cam.scrollX -= dx / cam.zoom;
        cam.scrollY -= dy / cam.zoom;
      }
    });

    scene.input.on('pointerup', () => {
      this.dragging = false;
    });

    scene.input.on('pointerupoutside', () => {
      this.dragging = false;
    });

    scene.input.on(
      'wheel',
      (p: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
        const before = cam.getWorldPoint(p.x, p.y);
        const next = Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.92 : 1.08), 0.24, 2.0);
        cam.setZoom(next);
        const after = cam.getWorldPoint(p.x, p.y);
        cam.scrollX += before.x - after.x;
        cam.scrollY += before.y - after.y;
      }
    );
  }

  /** 地图扩张后重新计算相机边界并复位 */
  refresh(): void {
    const cam = this.scene.cameras.main;
    this.applyBounds();
    this.center();
    cam.setZoom(this.fitZoom());
  }

  private applyBounds(): void {
    const b = worldBounds();
    this.scene.cameras.main.setBounds(-400, -820, b.width + 800, b.height + 1640);
  }

  /**
   * 适配缩放。
   * 岛的屏幕尺寸 = (gridW+gridH)*32 宽 × (gridW+gridH)*16 + 160 高（含建筑向上延伸）。
   * 横屏用宽高双约束取小值；竖屏按屏宽反推，宁可上下留白也不左右裁切。
   */
  private fitZoom(): number {
    const cam = this.scene.cameras.main;
    const g = gridSize();
    const islandW = (g.w + g.h) * (TILE_W / 2);
    const islandH = (g.w + g.h) * (TILE_H / 2) + 170;
    const portrait = cam.height > cam.width;
    const z = portrait
      ? cam.width / (islandW + 40)
      : Math.min(cam.width / (islandW + 60), cam.height / (islandH + 40));
    return Phaser.Math.Clamp(z, portrait ? 0.24 : 0.35, 1.5);
  }

  get wasDragged(): boolean {
    return this.dragged;
  }

  center(): void {
    const cam = this.scene.cameras.main;
    const c = worldCenter();
    // 竖屏时底部被操作栏与订单板占据，视野中心下移，让牧场整体上浮到可见区
    const cy = cam.height > cam.width ? c.y + 60 : c.y;
    cam.centerOn(c.x, cy);
  }

  zoomBy(k: number): void {
    const cam = this.scene.cameras.main;
    cam.setZoom(Phaser.Math.Clamp(cam.zoom * k, 0.24, 2.0));
  }
}
