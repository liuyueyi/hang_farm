import { TILE_H, TILE_W } from '../../data/layout';

/* ============================================================
   等轴测投影
   gx 向右下、gy 向左下；网格尺寸可随地图等级变化，
   所以偏移量与包围盒都是可变的，由 setGridSize 统一更新。
   ============================================================ */

let gridW = 16;
let gridH = 14;
let offsetX = gridH * (TILE_W / 2);

export function setGridSize(w: number, h: number): void {
  gridW = w;
  gridH = h;
  offsetX = h * (TILE_W / 2);
}

export function gridSize(): { w: number; h: number } {
  return { w: gridW, h: gridH };
}

export function isoX(gx: number, gy: number): number {
  return (gx - gy) * (TILE_W / 2) + offsetX;
}

export function isoY(gx: number, gy: number): number {
  return (gx + gy) * (TILE_H / 2);
}

/** 瓦片中心（贴图以中心为锚点） */
export function tileCenter(gx: number, gy: number): { x: number; y: number } {
  return { x: isoX(gx, gy), y: isoY(gx, gy) + TILE_H / 2 };
}

/** 角色脚底锚点：与瓦片中心共用同一深度基准，避免行动时与树/栅栏/作物穿模 */
export function actorPoint(gx: number, gy: number): { x: number; y: number } {
  return tileCenter(gx, gy);
}

/** 整座岛的屏幕包围盒（不含建筑向上延伸的部分） */
export function worldBounds(): { width: number; height: number } {
  return {
    width: (gridW + gridH) * (TILE_W / 2),
    height: (gridW + gridH) * (TILE_H / 2) + 320
  };
}

/** 视野中心：岛的水平中心 + 偏上的纵向位置（留出底部 UI） */
export function worldCenter(): { x: number; y: number } {
  return { x: (gridW + gridH) * (TILE_W / 2) / 2, y: 250 };
}
