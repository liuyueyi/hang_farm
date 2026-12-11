import Phaser from 'phaser';
import { PixelCanvas, isoProject, mix, mulberry32, shade, type Pt } from './pixel';
import { PAL } from './palette';
import { CROPS } from '../../data/crops';
import { BUILDINGS } from '../../data/buildings';
import { SPECIALISTS } from '../../data/specialists';
import { TILE_H, TILE_W } from '../../data/layout';
import type { TileKind } from '../../core/terrain';
import type { AnimalId, BuildingId, CropId, SpecialistId } from '../../core/types';

/* ============================================================
   程序化像素贴图工厂
   所有美术资源在运行时用 Canvas 2D 逐像素绘制，零外部依赖
   ============================================================ */

export const TEX = {
  tile: (k: TileKind) => `tile_${k}`,
  crop: (id: CropId, stage: number) => `crop_${id}_${stage}`,
  animal: (id: AnimalId) => `animal_${id}`,
  building: (id: BuildingId) => `bld_${id}`,
  house: 'bld_house',
  barn: 'bld_barn',
  mountain: (v: number) => `mountain_${v}`,
  tree: (v: number) => `tree_${v}`,
  bush: 'deco_bush',
  rock: 'deco_rock',
  scarecrow: 'deco_scarecrow',
  well: 'deco_well',
  hay: 'deco_hay',
  flower: (v: number) => `deco_flower_${v}`,
  lamp: 'deco_lamp',
  sign: 'deco_sign',
  palm: (v: number) => `tree_palm_${v}`,
  berry: (v: number) => `deco_berry_${v}`,
  mushroom: 'deco_mushroom',
  prop: (name: string) => `prop_${name}`,
  wild: (name: string) => `wild_${name}`,
  fence: (dir: 1 | -1) => `fence_${dir > 0 ? 'a' : 'b'}`,
  worker: (f: number) => `worker_${f}`,
  specialist: (id: SpecialistId, f: number) => `spec_${id}_${f}`,
  tent: 'prop_tent',
  stake: 'prop_stake',
  shadow: 'fx_shadow',
  glow: 'fx_glow',
  rain: 'p_rain',
  star: 'p_star',
  leaf: 'p_leaf',
  coin: 'p_coin',
  smoke: 'p_smoke'
};

/** 建筑贴图的锚点（用于 origin 计算） */
export const BUILDING_ANCHOR: Record<string, { ox: number; oy: number; w: number; h: number }> = {};

const HW = TILE_W / 2;
const HH = TILE_H / 2;

/* ---------------- 通用 ---------------- */

function diamondClip(pc: PixelCanvas, fn: () => void): void {
  const c = pc.ctx;
  c.save();
  c.beginPath();
  c.moveTo(HW, 0);
  c.lineTo(TILE_W, HH);
  c.lineTo(HW, TILE_H);
  c.lineTo(0, HH);
  c.closePath();
  c.clip();
  fn();
  c.restore();
}

function diamond(pc: PixelCanvas, color: number, inset = 0): void {
  const i = inset;
  pc.poly(
    [
      [HW, i],
      [TILE_W - i, HH],
      [HW, TILE_H - i],
      [i, HH]
    ],
    color
  );
}

/* ---------------- 地面瓦片 ---------------- */

function makeGrassTile(seed: number, base: number, light: number, dark: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, base);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [light, dark, mix(base, light, 0.5)], 0.34);
    const rnd = mulberry32(seed + 7);
    for (let i = 0; i < 7; i++) {
      const x = 10 + rnd() * 44;
      const y = 8 + rnd() * 16;
      pc.rect(x, y, 1, 2, dark);
      pc.px(x, y - 1, light);
    }
    // 底部轻微压暗，增加体积感
    pc.rect(6, 24, 52, 1, dark, 0.18);
  });
  return pc;
}

function makeSoilTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, PAL.soil);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 3, HH - 3, [PAL.soilLight, PAL.soilDark], 0.3);
    const c = pc.ctx;
    c.strokeStyle = `rgb(${(PAL.soilDeep >> 16) & 0xff},${(PAL.soilDeep >> 8) & 0xff},${PAL.soilDeep & 0xff})`;
    c.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      c.moveTo(6 + k * 10, 22 + k * 5);
      c.lineTo(30 + k * 10, 10 + k * 5);
      c.stroke();
    }
    // 边缘高光
    pc.line(HW, 1, TILE_W - 2, HH, PAL.soilLight, 1, 0.5);
  });
  return pc;
}

function makePathTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, PAL.path);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [PAL.pathLight, PAL.pathDark], 0.26);
    const rnd = mulberry32(seed + 3);
    for (let i = 0; i < 6; i++) {
      const x = 12 + rnd() * 40;
      const y = 10 + rnd() * 14;
      pc.rect(x, y, 2, 1, PAL.pathDark, 0.7);
      pc.px(x, y - 1, PAL.pathLight);
    }
  });
  return pc;
}

function makeWaterTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, PAL.water);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [PAL.waterLight, PAL.waterDeep], 0.16);
    const rnd = mulberry32(seed + 11);
    for (let i = 0; i < 4; i++) {
      const x = 12 + rnd() * 36;
      const y = 10 + rnd() * 14;
      pc.rect(x, y, 6, 1, PAL.waterFoam, 0.55);
      pc.rect(x + 2, y + 3, 4, 1, PAL.waterLight, 0.4);
    }
  });
  return pc;
}

/** 森林地表：深绿的林地 + 落叶 + 树影斑点 */
function makeForestTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, 0x4f7f3c);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [0x3c6b30, 0x6f9c4a, 0x5a8a3e], 0.4);
    const rnd = mulberry32(seed + 29);
    for (let i = 0; i < 10; i++) {
      const x = 8 + rnd() * 48;
      const y = 6 + rnd() * 20;
      // 落叶
      pc.rect(x, y, 2, 1, rnd() < 0.5 ? 0xb98b3c : 0x8f6a2e, 0.85);
      // 树影
      if (rnd() < 0.4) pc.ellipse(x + 3, y + 2, 5, 3, 0x2f5a28, 0.3);
    }
    pc.rect(6, 24, 52, 1, 0x2c5126, 0.24);
  });
  return pc;
}

/** 麦田地表：金黄麦浪 + 整齐的麦垄 */
function makeWheatTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, 0xd9b24e);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [0xc99a38, 0xf0cd6a, 0xe0b44c], 0.3);
    const rnd = mulberry32(seed + 41);
    // 斜向麦垄
    for (let k = -3; k <= 3; k++) {
      const x0 = 6 + k * 9;
      pc.line(x0, 21 + k * 3, x0 + 16, 9 + k * 3, 0xb8862c, 1, 0.35);
    }
    for (let i = 0; i < 12; i++) {
      const x = 8 + rnd() * 46;
      const y = 8 + rnd() * 16;
      pc.rect(x, y, 1, 3, 0xf7dd8c, 0.9);
      pc.px(x, y - 1, 0xfff0b8, 0.8);
    }
    pc.rect(6, 24, 52, 1, 0xa87824, 0.2);
  });
  return pc;
}

/** 芦苇滩：水边湿润的浅土 + 芦苇丛 */
function makeReedTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, 0xb9c99a);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [0x9fb884, 0xd2dcb0, 0xaec79a], 0.32);
    const rnd = mulberry32(seed + 53);
    for (let i = 0; i < 7; i++) {
      const x = 10 + rnd() * 42;
      const y = 9 + rnd() * 14;
      pc.rect(x, y - 3, 1, 5, 0x6f8f4a, 0.9);
      pc.px(x, y - 4, 0x8f6a34, 0.9);
    }
    // 水光
    pc.ellipse(20, 18, 8, 3, 0x8ec6dc, 0.28);
  });
  return pc;
}

function makeShallowTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, 0xd9c79c);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [0xecdcb4, 0xc2ae82], 0.28);
    // 水面漫过来的湿痕
    const rnd = mulberry32(seed + 5);
    for (let i = 0; i < 5; i++) {
      const x = 10 + rnd() * 40;
      const y = 8 + rnd() * 16;
      pc.ellipse(x, y, 4 + rnd() * 3, 2 + rnd(), 0x8ec6dc, 0.4);
      pc.px(x, y - 1, 0xc4e8f4, 0.6);
    }
    // 小石子
    for (let i = 0; i < 4; i++) {
      const x = 12 + rnd() * 38;
      const y = 10 + rnd() * 14;
      pc.px(x, y, 0xa89a78);
    }
  });
  return pc;
}

function makeRockTile(seed: number): PixelCanvas {
  const pc = new PixelCanvas(TILE_W, TILE_H);
  diamond(pc, 0x8f959e);
  diamondClip(pc, () => {
    pc.noiseDiamond(seed, HW, HH, HW - 2, HH - 2, [0xa9afb8, 0x6f757e, 0x9aa0a8], 0.42);
    const rnd = mulberry32(seed + 17);
    // 岩缝
    for (let i = 0; i < 3; i++) {
      const x = 14 + rnd() * 34;
      const y = 9 + rnd() * 15;
      pc.line(x, y, x + 4 + rnd() * 5, y + 2, 0x5c6169, 1, 0.55);
    }
    // 顶部受光
    pc.line(HW, 2, TILE_W - 4, HH, 0xc0c6ce, 1, 0.45);
  });
  return pc;
}

function makePastureTile(seed: number): PixelCanvas {
  const pc = makeGrassTile(seed, PAL.grassLight, PAL.grassTip, PAL.grass);
  const rnd = mulberry32(seed + 21);
  diamondClip(pc, () => {
    for (let i = 0; i < 3; i++) {
      const x = 16 + rnd() * 32;
      const y = 10 + rnd() * 12;
      const c = [0xfff3a1, 0xffb8c8, 0xd6c4ff][Math.floor(rnd() * 3)];
      pc.px(x, y, c);
      pc.px(x + 1, y, c);
      pc.px(x, y - 1, shade(c, 1.15));
    }
  });
  return pc;
}

/* ---------------- 作物 ---------------- */

function makeCrop(crop: CropId, stage: 1 | 2 | 3): PixelCanvas {
  const art = CROPS[crop].art;
  const W = 34;
  const H = 44;
  const pc = new PixelCanvas(W, H);
  const cx = 17;
  const base = 40;

  const leaf = (x: number, y: number, dir: number, scale = 1) => {
    pc.ellipse(x, y, 3.4 * scale, 2.2 * scale, art.leaf);
    pc.ellipse(x + dir * 0.8, y - 0.6, 2.2 * scale, 1.2 * scale, art.leafLight);
  };

  if (stage === 1) {
    pc.rect(cx - 1, base - 7, 2, 7, art.stem);
    leaf(cx - 4, base - 7, -1, 0.9);
    leaf(cx + 4, base - 8, 1, 0.9);
    pc.px(cx, base - 9, art.leafLight);
    return pc;
  }

  const height = stage === 2 ? 16 : 26;
  pc.rect(cx - 1, base - height, 2, height, art.stem);
  // 叶子
  for (let i = 0; i < (stage === 2 ? 2 : 3); i++) {
    const y = base - 6 - i * (height / 3);
    leaf(cx - 5, y, -1, stage === 2 ? 0.9 : 1.1);
    leaf(cx + 5, y - 2, 1, stage === 2 ? 0.9 : 1.1);
  }

  if (stage === 2) {
    pc.px(cx, base - height - 1, art.leafLight);
    return pc;
  }

  // 成熟形态：每种作物不同的果实表现
  switch (crop) {
    case 'wheat':
    case 'starwheat': {
      const glow = crop === 'starwheat';
      for (let i = -1; i <= 1; i++) {
        const x = cx + i * 6;
        const top = base - height - 6 + Math.abs(i) * 3;
        pc.line(x, base - 8, x, top + 4, art.stem);
        pc.ellipse(x, top, 3, 5, art.fruit);
        pc.ellipse(x - 1, top - 1, 1.6, 2.6, art.fruitLight);
        pc.px(x - 2, top + 2, shade(art.fruit, 0.85));
        pc.px(x + 2, top + 3, shade(art.fruit, 0.85));
        if (glow) {
          pc.px(x, top - 6, 0xffffff, 0.85);
          pc.px(x - 2, top - 4, art.fruitLight, 0.6);
          pc.px(x + 2, top - 5, art.fruitLight, 0.6);
        }
      }
      break;
    }
    case 'corn': {
      pc.rect(cx - 1, base - height, 2, height, art.stem);
      // 玉米穗
      pc.ellipse(cx + 4, base - height + 8, 3.6, 7, art.fruit);
      for (let i = 0; i < 4; i++) pc.rect(cx + 2, base - height + 4 + i * 3, 5, 1, shade(art.fruit, 0.88));
      pc.ellipse(cx + 3, base - height + 6, 1.4, 4, art.fruitLight);
      // 苞叶
      pc.poly(
        [
          [cx + 1, base - height + 14],
          [cx + 7, base - height + 16],
          [cx + 4, base - height + 2]
        ],
        shade(art.leaf, 0.8)
      );
      pc.px(cx - 1, base - height - 2, art.leafLight);
      break;
    }
    case 'pumpkin': {
      // 藤蔓 + 大南瓜
      pc.line(cx - 8, base - 3, cx + 2, base - 8, art.stem, 1);
      pc.ellipse(cx + 2, base - 6, 10, 7, art.fruit);
      pc.ellipse(cx + 2, base - 8, 8, 5, art.fruitLight);
      pc.rect(cx + 1, base - 14, 2, 3, art.stem);
      for (let i = -2; i <= 2; i++) pc.line(cx + 2 + i * 3, base - 12, cx + 2 + i * 3, base - 1, shade(art.fruit, 0.85), 1);
      pc.px(cx - 4, base - 10, shade(art.fruit, 1.15));
      break;
    }
    case 'oat': {
      // 细高的穗子，顶端下垂
      for (let i = -1; i <= 1; i++) {
        const x = cx + i * 5;
        const top = base - height - 4 + Math.abs(i) * 4;
        pc.line(x, base - 8, x, top, art.stem);
        for (let k = 0; k < 4; k++) {
          const yy = top + k * 2;
          pc.px(x - 1, yy, art.fruit);
          pc.px(x + 1, yy + 1, art.fruit);
          pc.px(x, yy, art.fruitLight);
        }
        pc.line(x, top, x - 2, top - 4, art.fruit);
        pc.line(x, top + 1, x + 2, top - 3, art.fruit);
      }
      break;
    }
    case 'cane': {
      // 分节的高秆
      const stalkH = height + 8;
      for (let i = -1; i <= 1; i++) {
        const x = cx + i * 6;
        const lean = i * 2;
        for (let y = base - 6; y > base - stalkH; y -= 7) {
          pc.rect(x + lean, y - 6, 3, 7, art.stem);
          pc.px(x + lean, y - 6, art.fruitLight);
          pc.rect(x + lean, y - 1, 3, 1, shade(art.stem, 0.78));
        }
        // 顶部长叶
        pc.poly(
          [
            [x + lean + 1, base - stalkH],
            [x + lean + 9, base - stalkH - 8],
            [x + lean + 3, base - stalkH + 2]
          ],
          art.leaf
        );
        pc.poly(
          [
            [x + lean + 1, base - stalkH + 3],
            [x + lean - 8, base - stalkH - 6],
            [x + lean - 2, base - stalkH + 5]
          ],
          art.leafLight
        );
      }
      break;
    }
    case 'moonberry': {
      // 灌木 + 浆果
      pc.ellipse(cx, base - 10, 11, 8, art.leaf);
      pc.ellipse(cx - 3, base - 12, 7, 5, art.leafLight);
      const rnd = mulberry32(9);
      for (let i = 0; i < 7; i++) {
        const bx = cx - 8 + rnd() * 16;
        const by = base - 16 + rnd() * 10;
        pc.ellipse(bx, by, 1.8, 1.8, art.fruit);
        pc.px(bx - 1, by - 1, art.fruitLight);
      }
      pc.px(cx + 6, base - 18, 0xffffff, 0.8);
      break;
    }
  }

  return pc;
}

/* ---------------- 动物 ---------------- */

function makeAnimal(id: AnimalId): PixelCanvas {
  const W = 40;
  const H = 34;
  const pc = new PixelCanvas(W, H);
  const base = 28;

  const outline = PAL.ink;

  switch (id) {
    case 'chicken': {
      const x = 20;
      // 身体
      pc.ellipse(x, base - 6, 7.5, 6.5, outline);
      pc.ellipse(x, base - 6, 6.5, 5.5, PAL.white);
      pc.ellipse(x + 1, base - 8, 5, 3.5, 0xfff8e8);
      // 尾巴
      pc.poly(
        [
          [x - 6, base - 7],
          [x - 11, base - 12],
          [x - 6, base - 10]
        ],
        PAL.cream
      );
      // 头
      pc.ellipse(x + 6, base - 13, 4.6, 4.4, outline);
      pc.ellipse(x + 6, base - 13, 3.8, 3.6, PAL.white);
      // 鸡冠
      pc.rect(x + 4, base - 19, 1, 3, PAL.red);
      pc.rect(x + 6, base - 20, 1, 4, PAL.red);
      pc.rect(x + 8, base - 18, 1, 2, PAL.red);
      // 喙
      pc.poly(
        [
          [x + 9, base - 13],
          [x + 13, base - 12],
          [x + 9, base - 11]
        ],
        PAL.orange
      );
      // 眼
      pc.px(x + 7, base - 14, outline);
      // 腿
      pc.rect(x - 2, base - 1, 1, 4, PAL.orange);
      pc.rect(x + 2, base - 1, 1, 4, PAL.orange);
      pc.rect(x - 3, base + 3, 3, 1, PAL.orange);
      pc.rect(x + 1, base + 3, 3, 1, PAL.orange);
      // 翅膀
      pc.ellipse(x - 1, base - 6, 3.4, 2.6, PAL.creamDark);
      break;
    }
    case 'duck': {
      const x = 20;
      // 身体（扁圆）
      pc.ellipse(x, base - 6, 8.5, 6, outline);
      pc.ellipse(x, base - 6, 7.5, 5, PAL.white);
      pc.ellipse(x - 1, base - 8, 5.5, 3, 0xfffdf4);
      // 尾巴翘起
      pc.poly(
        [
          [x - 7, base - 8],
          [x - 13, base - 13],
          [x - 7, base - 5]
        ],
        PAL.cream
      );
      // 脖子 + 头
      pc.rect(x + 4, base - 16, 3, 8, outline);
      pc.rect(x + 5, base - 16, 2, 8, PAL.white);
      pc.ellipse(x + 6, base - 18, 4.4, 4, outline);
      pc.ellipse(x + 6, base - 18, 3.6, 3.2, PAL.white);
      // 扁嘴
      pc.rect(x + 9, base - 18, 5, 2, PAL.orange);
      pc.rect(x + 9, base - 17, 4, 1, 0xf0a03c);
      // 眼
      pc.px(x + 7, base - 19, outline);
      // 翅膀
      pc.ellipse(x - 2, base - 6, 4, 2.6, PAL.creamDark);
      // 腿
      pc.rect(x - 2, base, 1, 3, PAL.orange);
      pc.rect(x + 2, base, 1, 3, PAL.orange);
      pc.rect(x - 3, base + 3, 3, 1, PAL.orange);
      pc.rect(x + 1, base + 3, 3, 1, PAL.orange);
      break;
    }
    case 'sheep': {
      const x = 20;
      // 云朵状身体
      const fluff: Array<[number, number, number]> = [
        [-6, -6, 5],
        [0, -8, 6],
        [6, -6, 5],
        [-3, -2, 5],
        [4, -2, 5]
      ];
      for (const [dx, dy, r] of fluff) pc.ellipse(x + dx, base + dy, r + 1, r + 1, outline);
      for (const [dx, dy, r] of fluff) pc.ellipse(x + dx, base + dy, r, r, PAL.white);
      pc.ellipse(x - 3, base - 9, 4, 3, 0xfffaf0);
      // 头
      pc.ellipse(x + 8, base - 8, 4.4, 4, outline);
      pc.ellipse(x + 8, base - 8, 3.6, 3.2, 0x4a3a30);
      // 耳朵
      pc.ellipse(x + 5, base - 10, 2, 1.2, 0x4a3a30);
      pc.ellipse(x + 11, base - 10, 2, 1.2, 0x4a3a30);
      // 眼
      pc.px(x + 9, base - 9, PAL.white);
      pc.px(x + 9, base - 8, PAL.white);
      // 腿
      for (const dx of [-6, -2, 3, 6]) {
        pc.rect(x + dx, base + 2, 1, 4, 0x4a3a30);
      }
      break;
    }
    case 'cow': {
      const x = 20;
      // 身体
      pc.ellipse(x - 1, base - 8, 12, 7.5, outline);
      pc.ellipse(x - 1, base - 8, 11, 6.5, PAL.white);
      // 黑斑
      pc.ellipse(x - 5, base - 9, 3.4, 2.6, 0x3a2f28);
      pc.ellipse(x + 3, base - 7, 2.6, 2.2, 0x3a2f28);
      pc.ellipse(x + 1, base - 12, 2, 1.6, 0x3a2f28);
      // 头
      pc.ellipse(x + 11, base - 11, 5, 4.4, outline);
      pc.ellipse(x + 11, base - 11, 4.2, 3.6, PAL.white);
      pc.ellipse(x + 13, base - 9, 2.4, 2, 0xf0b8b8);
      // 角
      pc.rect(x + 8, base - 17, 1, 3, PAL.creamDark);
      pc.rect(x + 14, base - 17, 1, 3, PAL.creamDark);
      pc.px(x + 8, base - 18, PAL.cream);
      pc.px(x + 14, base - 18, PAL.cream);
      // 眼
      pc.px(x + 12, base - 12, outline);
      // 腿
      for (const dx of [-8, -4, 2, 6]) {
        pc.rect(x + dx, base + 1, 2, 5, PAL.white);
        pc.rect(x + dx, base + 5, 2, 1, 0x3a2f28);
      }
      // 尾巴
      pc.line(x - 12, base - 10, x - 15, base - 5, 0x3a2f28);
      break;
    }
    case 'bee': {
      const x = 20;
      // 翅膀
      pc.ellipse(x - 2, base - 20, 5, 3, 0xffffff, 0.65);
      pc.ellipse(x + 4, base - 20, 4, 2.6, 0xffffff, 0.65);
      // 身体
      pc.ellipse(x, base - 12, 7, 5.5, outline);
      pc.ellipse(x, base - 12, 6, 4.6, PAL.gold);
      for (let i = -1; i <= 1; i++) pc.rect(x - 2 + i * 3, base - 16, 1, 9, 0x3a2f28);
      // 头
      pc.ellipse(x + 6, base - 13, 3.4, 3.2, outline);
      pc.ellipse(x + 6, base - 13, 2.6, 2.4, 0x3a2f28);
      pc.px(x + 7, base - 14, PAL.white);
      // 触角
      pc.line(x + 7, base - 16, x + 9, base - 19, 0x3a2f28);
      // 尾刺
      pc.poly(
        [
          [x - 7, base - 12],
          [x - 10, base - 11],
          [x - 7, base - 10]
        ],
        0x3a2f28
      );
      break;
    }
  }

  return pc;
}

/* ---------------- 建筑 ---------------- */

interface HouseOpts {
  w: number;
  d: number;
  wallH: number;
  roofH: number;
  wall: number;
  wallDark: number;
  roof: number;
  roofDark: number;
  trim?: number;
}

function drawIsoHouse(pc: PixelCanvas, o: HouseOpts, originX: number, originY: number): (u: number, v: number, z: number) => Pt {
  const pt = (u: number, v: number, z: number) => isoProject(originX, originY, u, v, z);
  const { w, d, wallH, roofH } = o;

  // 右侧墙（背光）
  pc.poly([pt(0, 0, 0), pt(0, -d, 0), pt(0, -d, wallH), pt(0, 0, wallH)], o.wallDark);
  // 左侧墙（受光）
  pc.poly([pt(0, 0, 0), pt(-w, 0, 0), pt(-w, 0, wallH), pt(0, 0, wallH)], o.wall);

  // 墙面木纹/砖缝
  for (let i = 1; i < 4; i++) {
    const z = (wallH / 4) * i;
    pc.line(...pt(0, 0, z), ...pt(-w, 0, z), shade(o.wall, 0.92), 1, 0.6);
    pc.line(...pt(0, 0, z), ...pt(0, -d, z), shade(o.wallDark, 0.9), 1, 0.6);
  }

  // 墙体轮廓
  pc.strokePoly([pt(0, 0, 0), pt(-w, 0, 0), pt(-w, 0, wallH), pt(0, 0, wallH)], PAL.ink, 1, 0.55);
  pc.strokePoly([pt(0, 0, 0), pt(0, -d, 0), pt(0, -d, wallH), pt(0, 0, wallH)], PAL.ink, 1, 0.55);
  // 屋角高光
  pc.line(...pt(0, 0, 0), ...pt(0, 0, wallH), shade(o.wall, 1.12), 1, 0.9);

  // 屋顶（四坡）
  const apex = pt(-w / 2, -d / 2, wallH + roofH);
  const eL0 = pt(-w - 0.22, 0.22, wallH - 2);
  const eL1 = pt(0.22, 0.22, wallH - 2);
  const eR1 = pt(0.22, -d - 0.22, wallH - 2);
  const eR0 = pt(-w - 0.22, -d - 0.22, wallH - 2);

  // 屋檐厚度
  pc.poly([eL0, eL1, [eL1[0], eL1[1] + 4], [eL0[0], eL0[1] + 4]], shade(o.roofDark, 0.8));
  pc.poly([eL1, eR1, [eR1[0], eR1[1] + 4], [eL1[0], eL1[1] + 4]], shade(o.roofDark, 0.7));

  // 两个可见坡面
  pc.poly([eL0, eL1, apex], o.roof);
  pc.poly([eL1, eR1, apex], o.roofDark);

  // 瓦片纹理
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const a: Pt = [eL0[0] + (apex[0] - eL0[0]) * t, eL0[1] + (apex[1] - eL0[1]) * t];
    const b: Pt = [eL1[0] + (apex[0] - eL1[0]) * t, eL1[1] + (apex[1] - eL1[1]) * t];
    pc.line(a[0], a[1], b[0], b[1], shade(o.roof, 0.88), 1, 0.5);
  }
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const a: Pt = [eL1[0] + (apex[0] - eL1[0]) * t, eL1[1] + (apex[1] - eL1[1]) * t];
    const b: Pt = [eR1[0] + (apex[0] - eR1[0]) * t, eR1[1] + (apex[1] - eR1[1]) * t];
    pc.line(a[0], a[1], b[0], b[1], shade(o.roofDark, 0.86), 1, 0.5);
  }

  // 屋脊高光 + 轮廓
  pc.line(...eL0, ...apex, shade(o.roof, 1.25), 1, 0.9);
  pc.strokePoly([eL0, apex, eR1], PAL.ink, 1, 0.4);
  pc.strokePoly([eL0, eL1, eR1], PAL.ink, 1, 0.3);
  pc.strokePoly([eL0, eR0, eR1], PAL.ink, 1, 0.2);

  return pt;
}

function makeBuilding(id: BuildingId): PixelCanvas {
  const def = BUILDINGS[id];
  const w = 2;
  const d = 2;
  const wallH = 44;
  const roofH = 22;
  const W = (w + d) * HW + 12;
  const H = (w + d) * HH + wallH + roofH + 16;
  const pc = new PixelCanvas(W, H);
  const originX = w * HW + 6;
  const originY = H - 6;

  const pt = drawIsoHouse(
    pc,
    {
      w,
      d,
      wallH,
      roofH,
      wall: def.art.wall,
      wallDark: def.art.wallDark,
      roof: def.art.roof,
      roofDark: def.art.roofDark
    },
    originX,
    originY
  );

  // 门（左墙）
  const doorW = w * 0.26;
  const doorH = 20;
  const du0 = -w * 0.72;
  const du1 = du0 + doorW;
  pc.poly([pt(du0, 0, 0), pt(du1, 0, 0), pt(du1, 0, doorH), pt(du0, 0, doorH)], PAL.woodDark);
  pc.poly([pt(du0 + 0.04, 0, 0), pt(du1 - 0.04, 0, 0), pt(du1 - 0.04, 0, doorH - 2), pt(du0 + 0.04, 0, doorH - 2)], PAL.wood);
  pc.px(...pt(du1 - 0.08, 0, doorH * 0.45), PAL.goldLight);
  // 门楣
  pc.line(...pt(du0 - 0.06, 0, doorH + 1), ...pt(du1 + 0.06, 0, doorH + 1), shade(def.art.wall, 0.7), 2);

  // 窗（右墙）
  const v0 = -d * 0.72;
  const v1 = v0 + d * 0.28;
  const z0 = wallH * 0.42;
  const z1 = wallH * 0.78;
  pc.poly([pt(0, v0, z0), pt(0, v1, z0), pt(0, v1, z1), pt(0, v0, z1)], PAL.woodDeep);
  pc.poly([pt(0, v0 + 0.03, z0 + 1), pt(0, v1 - 0.03, z0 + 1), pt(0, v1 - 0.03, z1 - 1), pt(0, v0 + 0.03, z1 - 1)], 0x9fd8f0);
  pc.poly([pt(0, v0 + 0.03, z0 + 1), pt(0, (v0 + v1) / 2, z0 + 1), pt(0, (v0 + v1) / 2, z1 - 1), pt(0, v0 + 0.03, z1 - 1)], 0x7ec4e8);
  pc.line(...pt(0, (v0 + v1) / 2, z0), ...pt(0, (v0 + v1) / 2, z1), PAL.woodDeep, 1);
  pc.line(...pt(0, v0, (z0 + z1) / 2), ...pt(0, v1, (z0 + z1) / 2), PAL.woodDeep, 1);

  // 烟囱
  const cu = -w * 0.3;
  const cv = -d * 0.75;
  const cz = wallH + roofH * 0.55;
  pc.poly([pt(cu, cv, cz), pt(cu + 0.24, cv, cz), pt(cu + 0.24, cv, cz + 12), pt(cu, cv, cz + 12)], 0x9a5b46);
  pc.poly([pt(cu, cv, cz + 12), pt(cu + 0.24, cv, cz + 12), pt(cu + 0.24, cv - 0.16, cz + 12), pt(cu, cv - 0.16, cz + 12)], 0x6f3f30);
  pc.rect(...pt(cu + 0.04, cv - 0.02, cz + 12), 4, 2, 0x4a2a20);

  // 各工坊专属细节
  switch (id) {
    case 'bakery': {
      // 条纹遮阳棚
      const a0 = -w * 0.82;
      const a1 = -w * 0.42;
      for (let i = 0; i < 5; i++) {
        const u0 = a0 + ((a1 - a0) / 5) * i;
        const u1 = a0 + ((a1 - a0) / 5) * (i + 1);
        pc.poly([pt(u0, 0.02, doorH + 6), pt(u1, 0.02, doorH + 6), pt(u1, 0.3, doorH + 1), pt(u0, 0.3, doorH + 1)], i % 2 ? PAL.cream : PAL.red);
      }
      // 面包招牌
      pc.rect(...pt(-w * 0.4, 0, doorH + 12), 10, 6, PAL.woodLight);
      pc.ellipse(pt(-w * 0.4, 0, doorH + 12)[0] + 5, pt(-w * 0.4, 0, doorH + 12)[1] + 3, 3.4, 2.2, PAL.gold);
      break;
    }
    case 'loom': {
      // 晾布
      for (let i = 0; i < 3; i++) {
        const u = -w * 0.8 + i * 0.3;
        pc.poly([pt(u, 0.03, wallH - 6), pt(u + 0.22, 0.03, wallH - 6), pt(u + 0.22, 0.03, wallH - 22), pt(u, 0.03, wallH - 22)], [PAL.blue, PAL.cream, PAL.purpleLight][i]);
      }
      break;
    }
    case 'dairy': {
      // 门口奶罐
      const p = pt(-w * 0.36, 0.35, 0);
      pc.rect(p[0] - 3, p[1] - 9, 6, 9, PAL.stoneLight);
      pc.rect(p[0] - 3, p[1] - 9, 6, 2, PAL.stone);
      pc.rect(p[0] - 1, p[1] - 11, 2, 2, PAL.stone);
      break;
    }
    case 'apiary': {
      // 蜂箱
      const p = pt(-w * 0.34, 0.42, 0);
      pc.rect(p[0] - 4, p[1] - 12, 9, 4, PAL.gold);
      pc.rect(p[0] - 4, p[1] - 8, 9, 4, PAL.goldLight);
      pc.rect(p[0] - 4, p[1] - 4, 9, 3, PAL.goldDark);
      pc.rect(p[0] - 5, p[1] - 14, 11, 2, PAL.woodDark);
      break;
    }
    case 'cannery': {
      // 木箱
      const p = pt(-w * 0.34, 0.4, 0);
      pc.rect(p[0] - 4, p[1] - 8, 8, 8, PAL.wood);
      pc.rect(p[0] - 4, p[1] - 8, 8, 2, PAL.woodLight);
      pc.rect(p[0] - 4, p[1] - 4, 8, 1, PAL.woodDark);
      break;
    }
    case 'starworks': {
      // 屋顶发光星
      const p = pt(-w / 2, -d / 2, wallH + roofH + 10);
      for (let i = -3; i <= 3; i++) {
        pc.px(p[0] + i, p[1], PAL.goldLight, 0.9 - Math.abs(i) * 0.2);
        pc.px(p[0], p[1] + i, PAL.goldLight, 0.9 - Math.abs(i) * 0.2);
      }
      pc.rect(p[0] - 1, p[1] - 1, 3, 3, PAL.white);
      break;
    }
  }

  // 地面阴影
  const sh = pt(-w / 2, -d / 2, 0);
  pc.ctx.globalAlpha = 0.18;
  pc.ellipse(sh[0], sh[1] + 4, (w + d) * 7, (w + d) * 3.2, PAL.shadow);
  pc.ctx.globalAlpha = 1;

  BUILDING_ANCHOR[id] = { ox: originX, oy: originY, w: W, h: H };
  return pc;
}

function makeHouse(): PixelCanvas {
  const w = 2;
  const d = 2;
  const wallH = 44;
  const roofH = 30;
  const W = (w + d) * HW + 12;
  const H = (w + d) * HH + wallH + roofH + 16;
  const pc = new PixelCanvas(W, H);
  const originX = w * HW + 6;
  const originY = H - 6;
  const pt = drawIsoHouse(
    pc,
    { w, d, wallH, roofH, wall: 0xf0dfc0, wallDark: 0xcdb894, roof: 0xd0564a, roofDark: 0xa03a32 },
    originX,
    originY
  );

  // 门
  const du0 = -w * 0.7;
  const du1 = du0 + w * 0.26;
  pc.poly([pt(du0, 0, 0), pt(du1, 0, 0), pt(du1, 0, 22), pt(du0, 0, 22)], PAL.woodDark);
  pc.poly([pt(du0 + 0.04, 0, 0), pt(du1 - 0.04, 0, 0), pt(du1 - 0.04, 0, 20), pt(du0 + 0.04, 0, 20)], PAL.wood);
  pc.px(...pt(du1 - 0.06, 0, 10), PAL.goldLight);

  // 窗
  const v0 = -d * 0.74;
  const v1 = v0 + d * 0.26;
  pc.poly([pt(0, v0, 16), pt(0, v1, 16), pt(0, v1, 30), pt(0, v0, 30)], PAL.woodDeep);
  pc.poly([pt(0, v0 + 0.03, 17), pt(0, v1 - 0.03, 17), pt(0, v1 - 0.03, 29), pt(0, v0 + 0.03, 29)], 0xffe9a8);
  pc.line(...pt(0, (v0 + v1) / 2, 16), ...pt(0, (v0 + v1) / 2, 30), PAL.woodDeep, 1);
  pc.line(...pt(0, v0, 23), ...pt(0, v1, 23), PAL.woodDeep, 1);

  // 门廊灯
  pc.rect(...pt(du0 - 0.06, 0, 26), 2, 3, PAL.goldLight);

  const sh = pt(-w / 2, -d / 2, 0);
  pc.ctx.globalAlpha = 0.18;
  pc.ellipse(sh[0], sh[1] + 4, (w + d) * 7, (w + d) * 3.2, PAL.shadow);
  pc.ctx.globalAlpha = 1;

  BUILDING_ANCHOR.house = { ox: originX, oy: originY, w: W, h: H };
  return pc;
}

function makeBarn(): PixelCanvas {
  const w = 3;
  const d = 2;
  const wallH = 48;
  const roofH = 30;
  const W = (w + d) * HW + 12;
  const H = (w + d) * HH + wallH + roofH + 16;
  const pc = new PixelCanvas(W, H);
  const originX = w * HW + 6;
  const originY = H - 6;
  const pt = drawIsoHouse(
    pc,
    { w, d, wallH, roofH, wall: 0xc9574c, wallDark: 0xa03f37, roof: 0x8a8f96, roofDark: 0x666b72 },
    originX,
    originY
  );

  // 白色门框 + X 型门板
  const du0 = -w * 0.66;
  const du1 = du0 + w * 0.3;
  pc.poly([pt(du0, 0, 0), pt(du1, 0, 0), pt(du1, 0, 30), pt(du0, 0, 30)], PAL.white);
  pc.poly([pt(du0 + 0.05, 0, 1), pt(du1 - 0.05, 0, 1), pt(du1 - 0.05, 0, 28), pt(du0 + 0.05, 0, 28)], PAL.redDark);
  pc.line(...pt(du0 + 0.05, 0, 1), ...pt(du1 - 0.05, 0, 28), PAL.cream, 1);
  pc.line(...pt(du0 + 0.05, 0, 28), ...pt(du1 - 0.05, 0, 1), PAL.cream, 1);

  const sh = pt(-w / 2, -d / 2, 0);
  pc.ctx.globalAlpha = 0.18;
  pc.ellipse(sh[0], sh[1] + 4, (w + d) * 7, (w + d) * 3.2, PAL.shadow);
  pc.ctx.globalAlpha = 1;

  BUILDING_ANCHOR.barn = { ox: originX, oy: originY, w: W, h: H };
  return pc;
}

/* ---------------- 装饰物 ---------------- */

function makeTree(variant: number): PixelCanvas {
  const W = 52;
  const H = 72;
  const pc = new PixelCanvas(W, H);
  const cx = 26;
  const base = 64;

  // 树干
  pc.rect(cx - 3, base - 22, 6, 22, PAL.woodDeep);
  pc.rect(cx - 2, base - 22, 4, 22, PAL.wood);
  pc.rect(cx - 1, base - 22, 2, 22, PAL.woodLight);
  // 根部
  pc.rect(cx - 6, base - 3, 12, 3, PAL.woodDark);

  const blobs: Array<[number, number, number]> =
    variant === 0
      ? [
          [-9, -34, 11],
          [8, -36, 12],
          [0, -44, 13],
          [-4, -28, 10],
          [6, -26, 9]
        ]
      : variant === 1
        ? [
            [-8, -38, 9],
            [8, -40, 9],
            [0, -50, 11],
            [-2, -30, 9]
          ]
        : [
            [-10, -32, 10],
            [9, -33, 10],
            [0, -40, 12]
          ];

  // 轮廓
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx, base + dy, r + 1, r + 1, PAL.leafDark);
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx, base + dy, r, r, variant === 1 ? PAL.leafDark : PAL.leaf);
  // 受光面
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx - r * 0.28, base + dy - r * 0.34, r * 0.62, r * 0.5, variant === 1 ? PAL.leaf : PAL.leafLight);
  // 高光点
  const rnd = mulberry32(31 + variant);
  for (let i = 0; i < 14; i++) {
    const dx = -16 + rnd() * 32;
    const dy = -52 + rnd() * 28;
    pc.px(cx + dx, base + dy, PAL.grassTip, 0.7);
  }
  if (variant === 2) {
    for (let i = 0; i < 6; i++) {
      const dx = -12 + rnd() * 24;
      const dy = -44 + rnd() * 18;
      pc.ellipse(cx + dx, base + dy, 2, 2, PAL.red);
      pc.px(cx + dx - 1, base + dy - 1, PAL.redDark);
    }
  }
  return pc;
}

function makeBush(): PixelCanvas {
  const pc = new PixelCanvas(34, 26);
  const cx = 17;
  const base = 22;
  const blobs: Array<[number, number, number]> = [
    [-6, -4, 6],
    [6, -5, 6],
    [0, -9, 7]
  ];
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx, base + dy, r + 1, r + 1, PAL.leafDark);
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx, base + dy, r, r, PAL.leaf);
  for (const [dx, dy, r] of blobs) pc.ellipse(cx + dx - 2, base + dy - 2, r * 0.55, r * 0.45, PAL.leafLight);
  const rnd = mulberry32(77);
  for (let i = 0; i < 4; i++) pc.px(cx - 8 + rnd() * 16, base - 10 + rnd() * 8, PAL.red);
  return pc;
}

function makeRock(): PixelCanvas {
  const pc = new PixelCanvas(26, 20);
  const base = 17;
  pc.ellipse(13, base - 4, 10, 6, PAL.stoneDark);
  pc.ellipse(12, base - 6, 8.5, 5, PAL.stone);
  pc.ellipse(10, base - 8, 5, 2.6, PAL.stoneLight);
  pc.px(16, base - 3, PAL.stoneLight, 0.6);
  return pc;
}

function makeFlower(v: number): PixelCanvas {
  const pc = new PixelCanvas(12, 14);
  const colors = [0xffe066, 0xff9fb5, 0xb9a6ff, 0xfffdf6];
  const c = colors[v % colors.length];
  pc.rect(5, 8, 1, 5, PAL.leafDark);
  pc.ellipse(4, 7, 1.6, 1.4, PAL.leaf);
  pc.ellipse(8, 8, 1.4, 1.2, PAL.leafLight);
  pc.ellipse(6, 4, 2.2, 2.2, c);
  pc.px(6, 4, PAL.goldLight);
  return pc;
}

function makeLamp(): PixelCanvas {
  const pc = new PixelCanvas(18, 52);
  const cx = 9;
  const base = 48;
  pc.rect(cx - 1, base - 30, 2, 30, PAL.woodDark);
  pc.rect(cx - 1, base - 30, 1, 30, PAL.woodLight);
  pc.rect(cx - 4, base - 2, 8, 2, PAL.woodDeep);
  // 灯罩
  pc.rect(cx - 4, base - 38, 8, 8, PAL.ink);
  pc.rect(cx - 3, base - 37, 6, 6, PAL.goldLight);
  pc.rect(cx - 2, base - 36, 4, 4, PAL.white);
  pc.rect(cx - 5, base - 40, 10, 2, PAL.woodDark);
  pc.rect(cx - 2, base - 42, 4, 2, PAL.woodDark);
  return pc;
}

function makeSign(): PixelCanvas {
  const pc = new PixelCanvas(30, 26);
  const base = 22;
  pc.rect(14, base - 12, 2, 12, PAL.woodDark);
  pc.rect(3, 4, 24, 12, PAL.woodDark);
  pc.rect(4, 5, 22, 10, PAL.wood);
  pc.rect(6, 8, 18, 1, PAL.cream);
  pc.rect(6, 11, 13, 1, PAL.cream);
  pc.rect(2, base - 1, 26, 2, PAL.woodDeep);
  return pc;
}

function makeScarecrow(): PixelCanvas {
  const pc = new PixelCanvas(34, 52);
  const cx = 17;
  const base = 48;
  // 立杆
  pc.rect(cx - 1, base - 34, 3, 34, PAL.woodDark);
  pc.rect(cx - 1, base - 34, 1, 34, PAL.woodLight);
  // 横杆
  pc.rect(cx - 12, base - 28, 24, 2, PAL.woodDark);
  // 衣服
  pc.poly(
    [
      [cx - 9, base - 28],
      [cx + 9, base - 28],
      [cx + 7, base - 12],
      [cx - 7, base - 12]
    ],
    0x9a5b46
  );
  pc.rect(cx - 9, base - 24, 18, 2, 0xd9a83f);
  pc.rect(cx - 8, base - 19, 16, 1, 0xd9a83f);
  // 稻草手
  for (let i = 0; i < 4; i++) {
    pc.rect(cx - 13 + i, base - 28, 1, 3, PAL.gold);
    pc.rect(cx + 9 + i, base - 28, 1, 3, PAL.gold);
  }
  // 头
  pc.ellipse(cx, base - 36, 7, 6.5, PAL.ink);
  pc.ellipse(cx, base - 36, 6, 5.5, 0xd9c08a);
  pc.px(cx - 3, base - 37, PAL.ink);
  pc.px(cx + 3, base - 37, PAL.ink);
  pc.rect(cx - 3, base - 33, 6, 1, 0x8a6a44);
  // 草帽
  pc.ellipse(cx, base - 42, 10, 3, PAL.woodDark);
  pc.ellipse(cx, base - 44, 5.5, 4, PAL.gold);
  pc.rect(cx - 4, base - 45, 8, 1, PAL.goldDark);
  return pc;
}

function makeWell(): PixelCanvas {
  const pc = new PixelCanvas(44, 44);
  const cx = 22;
  const base = 38;
  // 石井
  pc.ellipse(cx, base - 4, 13, 7, PAL.stoneDark);
  pc.ellipse(cx, base - 6, 12, 6, PAL.stone);
  pc.ellipse(cx, base - 7, 9, 4.5, PAL.waterDeep);
  pc.ellipse(cx, base - 7, 7, 3.4, PAL.water);
  pc.rect(cx - 13, base - 12, 26, 7, PAL.stone);
  for (let i = 0; i < 6; i++) pc.rect(cx - 13 + i * 4.4, base - 12, 1, 7, PAL.stoneDark, 0.6);
  // 支架
  pc.rect(cx - 10, base - 30, 2, 18, PAL.woodDark);
  pc.rect(cx + 8, base - 30, 2, 18, PAL.woodDark);
  pc.rect(cx - 11, base - 31, 22, 2, PAL.wood);
  // 小屋顶
  pc.poly(
    [
      [cx - 13, base - 31],
      [cx + 13, base - 31],
      [cx + 9, base - 38],
      [cx - 9, base - 38]
    ],
    PAL.red
  );
  pc.poly(
    [
      [cx - 13, base - 31],
      [cx + 13, base - 31],
      [cx + 13, base - 29],
      [cx - 13, base - 29]
    ],
    PAL.redDark
  );
  // 水桶
  pc.rect(cx - 2, base - 22, 5, 4, PAL.wood);
  pc.rect(cx - 2, base - 22, 5, 1, PAL.woodLight);
  pc.line(cx, base - 22, cx, base - 31, PAL.creamDark);
  return pc;
}

function makeHaybale(): PixelCanvas {
  const pc = new PixelCanvas(30, 24);
  const base = 21;
  pc.rect(2, base - 14, 26, 14, PAL.goldDark);
  pc.rect(3, base - 14, 24, 12, PAL.gold);
  pc.rect(3, base - 14, 24, 3, PAL.goldLight);
  for (let i = 0; i < 10; i++) pc.rect(4 + i * 2.2, base - 11, 1, 9, PAL.goldDark, 0.5);
  pc.rect(8, base - 15, 2, 15, PAL.woodDark);
  pc.rect(19, base - 15, 2, 15, PAL.woodDark);
  return pc;
}

function makeFence(dir: 1 | -1): PixelCanvas {
  const pc = new PixelCanvas(40, 34);
  const y0 = 26;
  const y1 = 8;
  const x0 = 4;
  const x1 = 36;
  const draw = (x: number, y: number) => {
    pc.rect(x - 1, y - 12, 3, 14, PAL.woodDark);
    pc.rect(x - 1, y - 12, 1, 14, PAL.woodLight);
    pc.rect(x - 2, y - 13, 5, 2, PAL.wood);
  };
  if (dir > 0) {
    pc.line(x0, y0 - 8, x1, y1 - 8, PAL.wood, 2);
    pc.line(x0, y0 - 3, x1, y1 - 3, PAL.wood, 2);
    pc.line(x0, y0 - 8, x1, y1 - 8, PAL.woodLight, 1, 0.6);
    draw(x0, y0);
    draw(x1, y1);
    draw((x0 + x1) / 2, (y0 + y1) / 2);
  } else {
    pc.line(x1, y0 - 8, x0, y1 - 8, PAL.wood, 2);
    pc.line(x1, y0 - 3, x0, y1 - 3, PAL.wood, 2);
    pc.line(x1, y0 - 8, x0, y1 - 8, PAL.woodLight, 1, 0.6);
    draw(x1, y0);
    draw(x0, y1);
    draw((x0 + x1) / 2, (y0 + y1) / 2);
  }
  return pc;
}

/* ---------------- 工人（牧场精灵） ---------------- */

/**
 * Q 版牧场小精灵：大脑袋、圆眼睛、腮红、草帽、尖耳朵、绿袍子。
 * 两帧腿部交替行走；origin 在脚底 (0.5, 0.9)。
 */
function makeWorker(frame: number): PixelCanvas {
  const W = 32;
  const H = 42;
  const pc = new PixelCanvas(W, H);
  const cx = 16;
  const base = 39;

  const skin = 0xffd9b3;
  const skinDark = 0xf0b98c;
  const blush = 0xff9d9d;
  const ink = 0x3a2b23;
  const eye = 0x2a2220;
  const cloth = 0x86c85f;
  const clothDark = 0x5d9c3e;
  const hat = 0xf2c96b;
  const hatDark = 0xd9a53e;
  const hair = 0x784e30;
  const boot = 0x7a4b2a;

  const sw = frame === 0 ? 0 : 1;

  // 腿 + 鞋（两帧交替）
  pc.rect(cx - 5 + sw, base - 6, 4, 6, clothDark);
  pc.rect(cx + 1 - sw, base - 6, 4, 6, clothDark);
  pc.rect(cx - 6 + sw, base - 2, 5, 2, boot);
  pc.rect(cx + 1 - sw, base - 2, 5, 2, boot);

  // 身体：圆润小袍子 + 领口
  pc.ellipse(cx, base - 11, 8, 7, clothDark);
  pc.ellipse(cx, base - 12, 7, 6, cloth);
  pc.ellipse(cx, base - 17, 4, 2, 0xf7e7c0);

  // 小手（随步伐轻摆）
  pc.ellipse(cx - 9, base - 11 + sw, 2.5, 3, skin);
  pc.ellipse(cx + 9, base - 11 - sw, 2.5, 3, skin);

  // 头
  const hy = base - 25;
  // 尖精灵耳
  pc.poly([[cx - 9, hy - 1], [cx - 14, hy - 6], [cx - 10, hy + 4]], skinDark);
  pc.poly([[cx + 9, hy - 1], [cx + 14, hy - 6], [cx + 10, hy + 4]], skinDark);
  // 脸轮廓 + 脸颊
  pc.ellipse(cx, hy, 11, 10, ink);
  pc.ellipse(cx, hy, 10, 9, skin);
  // 刘海
  pc.ellipse(cx, hy - 6, 10, 5, hair);
  pc.rect(cx - 9, hy - 5, 4, 3, hair);
  pc.rect(cx + 5, hy - 5, 4, 3, hair);
  // 大眼睛 + 高光
  pc.ellipse(cx - 4, hy + 1, 2.2, 3, eye);
  pc.ellipse(cx + 4, hy + 1, 2.2, 3, eye);
  pc.ellipse(cx - 5, hy - 1, 0.9, 1, 0xffffff);
  pc.ellipse(cx + 3, hy - 1, 0.9, 1, 0xffffff);
  // 腮红
  pc.ellipse(cx - 7, hy + 4, 2, 1.4, blush);
  pc.ellipse(cx + 7, hy + 4, 2, 1.4, blush);
  // 微笑
  pc.rect(cx - 1, hy + 5, 3, 1, ink);

  // 草帽
  pc.ellipse(cx, hy - 9, 12, 3.2, hatDark);
  pc.ellipse(cx, hy - 10, 11, 3, hat);
  pc.ellipse(cx, hy - 13, 6, 4.5, hat);
  pc.ellipse(cx, hy - 14, 5, 3, hatDark);
  return pc;
}

/* ---------------- 边界：帐篷 / 木桩 ---------------- */

/** 开荒营地的帐篷（未开垦荒野的入口） */
function makeTent(): PixelCanvas {
  const pc = new PixelCanvas(64, 50);
  const base = 44;
  const cx = 32;
  // 地面阴影
  pc.ctx.globalAlpha = 0.22;
  pc.ellipse(cx, base + 1, 26, 7, PAL.shadow);
  pc.ctx.globalAlpha = 1;
  // 帐篷主体
  pc.poly([[cx, base - 34], [cx - 24, base], [cx + 24, base]], 0xd9cbb0);
  pc.poly([[cx, base - 34], [cx - 24, base], [cx - 4, base]], 0xf0e4cc);
  pc.poly([[cx, base - 34], [cx + 24, base], [cx + 4, base]], 0xb8a888);
  // 门洞
  pc.poly([[cx, base - 20], [cx - 8, base], [cx + 8, base]], 0x4a3524);
  // 支撑杆 + 小旗
  pc.rect(cx - 1, base - 44, 2, 14, PAL.woodDark);
  pc.poly([[cx + 1, base - 44], [cx + 13, base - 41], [cx + 1, base - 38]], 0xd9772f);
  // 缝合线
  pc.line(cx, base - 32, cx, base - 2, 0xa89878, 1, 0.5);
  pc.line(cx - 12, base - 16, cx - 4, base - 16, 0xa89878, 1, 0.4);
  return pc;
}

/** 边界木桩：标记「牧场到此为止」，顶上削尖、缠着麻绳 */
function makeStake(): PixelCanvas {
  const pc = new PixelCanvas(20, 38);
  const base = 34;
  // 尖头
  pc.poly(
    [
      [10, base - 36],
      [14, base - 26],
      [6, base - 26]
    ],
    PAL.wood
  );
  pc.poly(
    [
      [10, base - 36],
      [10, base - 26],
      [6, base - 26]
    ],
    PAL.woodLight
  );
  // 桩身
  pc.rect(7, base - 26, 6, 26, PAL.woodDark);
  pc.rect(7, base - 26, 2, 26, PAL.woodLight);
  // 麻绳
  pc.rect(5, base - 21, 10, 2, 0xd8c8a0, 0.95);
  pc.rect(5, base - 16, 10, 1, 0xd8c8a0, 0.6);
  // 底部土块
  pc.ellipse(10, base - 1, 6, 2, 0x6b4a2c, 0.5);
  return pc;
}

/* ---------------- 专职精灵（开荒 / 渔夫 / 猎人 / 矿工） ---------------- */

/**
 * 与牧场精灵同一套 Q 版比例：大头、圆眼、腮红、尖耳朵。
 * 通过帽子 + 手持工具 + 衣服配色区分职业，两帧交替摆动。
 */
function makeSpecialist(id: SpecialistId, frame: number): PixelCanvas {
  const a = SPECIALISTS[id].art;
  // 画布留出右侧余量，避免斧/竿/镐越界被裁；身体中心 = 23，配合 origin(0.5,0.9)
  const W = 46;
  const H = 46;
  const pc = new PixelCanvas(W, H);
  const cx = 23;
  const base = 43;

  const skin = 0xffd9b3;
  const skinDark = 0xf0b98c;
  const blush = 0xff9d9d;
  const ink = 0x3a2b23;
  const eye = 0x2a2220;
  const hair = 0x6b4630;
  const boot = 0x6a4630;
  const sw = frame === 0 ? 0 : 1;

  // 腿 + 靴子
  pc.rect(cx - 5 + sw, base - 6, 4, 6, a.clothDark);
  pc.rect(cx + 1 - sw, base - 6, 4, 6, a.clothDark);
  pc.rect(cx - 6 + sw, base - 2, 5, 2, boot);
  pc.rect(cx + 1 - sw, base - 2, 5, 2, boot);

  // 袍子
  pc.ellipse(cx, base - 11, 8, 7, a.clothDark);
  pc.ellipse(cx, base - 12, 7, 6, a.cloth);
  pc.rect(cx - 7, base - 9, 14, 2, a.hatDark);
  // 领巾
  pc.ellipse(cx, base - 17, 4, 2, a.accent);

  // 小手
  pc.ellipse(cx - 9, base - 11 + sw, 2.5, 3, skin);
  pc.ellipse(cx + 9, base - 11 - sw, 2.5, 3, skin);

  // 头
  const hy = base - 25;
  pc.poly([[cx - 9, hy - 1], [cx - 14, hy - 6], [cx - 10, hy + 4]], skinDark);
  pc.poly([[cx + 9, hy - 1], [cx + 14, hy - 6], [cx + 10, hy + 4]], skinDark);
  pc.ellipse(cx, hy, 11, 10, ink);
  pc.ellipse(cx, hy, 10, 9, skin);
  // 刘海
  pc.ellipse(cx, hy - 6, 10, 5, hair);
  // 眼睛
  pc.ellipse(cx - 4, hy + 1, 2.2, 3, eye);
  pc.ellipse(cx + 4, hy + 1, 2.2, 3, eye);
  pc.ellipse(cx - 5, hy - 1, 0.9, 1, 0xffffff);
  pc.ellipse(cx + 3, hy - 1, 0.9, 1, 0xffffff);
  // 腮红 + 微笑
  pc.ellipse(cx - 7, hy + 4, 2, 1.4, blush);
  pc.ellipse(cx + 7, hy + 4, 2, 1.4, blush);
  pc.rect(cx - 1, hy + 5, 3, 1, ink);

  switch (id) {
    case 'pioneer': {
      // 宽檐皮帽
      pc.ellipse(cx, hy - 8, 12, 3.2, a.hatDark);
      pc.ellipse(cx, hy - 9, 11, 3, a.hat);
      pc.ellipse(cx, hy - 12, 6, 4.4, a.hat);
      pc.rect(cx - 6, hy - 11, 12, 1.6, a.hatDark);
      // 背后的斧头（木柄 + 金属斧刃 + 高光）
      pc.rect(cx + 10, base - 24, 3, 23, 0x8a5a34);
      pc.rect(cx + 10, base - 24, 1, 23, 0xa8703f);
      pc.poly([[cx + 12, base - 25], [cx + 18, base - 28], [cx + 18, base - 19], [cx + 12, base - 21]], a.tool);
      pc.line(cx + 17, base - 26, cx + 17, base - 21, 0xf2f8ff, 1, 0.9);
      break;
    }
    case 'fisher': {
      // 渔夫帽
      pc.ellipse(cx, hy - 8, 12, 2.6, a.hatDark);
      pc.rect(cx - 8, hy - 15, 16, 7, a.hat);
      pc.rect(cx - 8, hy - 15, 16, 2, a.hatDark);
      pc.rect(cx - 9, hy - 9, 18, 1.6, a.hatDark);
      // 鱼竿 + 鱼线 + 浮标（竿身加粗，1x 下也能看出是钓竿）
      pc.line(cx + 8, base - 8, cx + 19, base - 30, 0x8a5a34, 2.2);
      pc.line(cx + 8, base - 8, cx + 13, base - 19, 0xa8703f, 1);
      pc.line(cx + 19, base - 30, cx + 19, base - 15, 0xf2f6ff, 1, 0.9);
      pc.rect(cx + 18, base - 17, 3, 3, 0xff6b6b);
      pc.px(cx + 19, base - 17, 0xffd0d0);
      break;
    }
    case 'hunter': {
      // 兜帽 + 羽毛
      pc.ellipse(cx, hy - 5, 11, 8, a.hatDark);
      pc.ellipse(cx, hy - 3, 10, 7, a.hat);
      pc.ellipse(cx, hy + 1, 8, 6, skin);
      pc.ellipse(cx - 4, hy + 1, 2.2, 3, eye);
      pc.ellipse(cx + 4, hy + 1, 2.2, 3, eye);
      pc.ellipse(cx - 5, hy - 1, 0.9, 1, 0xffffff);
      pc.ellipse(cx + 3, hy - 1, 0.9, 1, 0xffffff);
      pc.ellipse(cx - 6, hy + 4, 2, 1.3, blush);
      pc.ellipse(cx + 6, hy + 4, 2, 1.3, blush);
      pc.poly([[cx + 7, hy - 10], [cx + 15, hy - 18], [cx + 9, hy - 8]], a.accent);
      // 背后的弓（弓臂加粗 + 弓弦高亮）
      pc.line(cx - 11, base - 23, cx - 16, base - 10, 0x8a5a34, 2);
      pc.line(cx - 11, base - 23, cx - 7, base - 10, 0x8a5a34, 2);
      pc.line(cx - 16, base - 10, cx - 7, base - 10, 0xf6ecd2, 1, 0.95);
      pc.rect(cx - 13, base - 18, 4, 2, 0x8a5a34);
      break;
    }
    case 'miner': {
      // 安全帽 + 头灯
      pc.ellipse(cx, hy - 9, 9.5, 3, a.hatDark);
      pc.ellipse(cx, hy - 10, 9, 3.4, a.hat);
      pc.rect(cx - 9, hy - 13, 18, 3, a.hat);
      pc.rect(cx - 2, hy - 15, 5, 3, 0xfff3a8);
      pc.px(cx + 1, hy - 14, 0xffffff);
      // 镐（木柄 + 宽金属镐头，加粗保证 1x 可读）
      pc.line(cx + 10, base - 3, cx + 14, base - 23, 0x8a5a34, 2.4);
      pc.line(cx + 10, base - 3, cx + 12, base - 13, 0xa8703f, 1);
      pc.line(cx + 8, base - 24, cx + 20, base - 21, a.tool, 2.4);
      pc.line(cx + 8, base - 24, cx + 20, base - 21, 0xf2f8ff, 1, 0.45);
      pc.px(cx + 20, base - 22, 0xdfe8f0);
      break;
    }
  }

  return pc;
}

/* ---------------- 特效贴图 ---------------- */

function makeShadow(): PixelCanvas {
  const pc = new PixelCanvas(28, 12);
  pc.ctx.globalAlpha = 0.28;
  pc.ellipse(14, 6, 12, 4.5, PAL.shadow);
  pc.ctx.globalAlpha = 1;
  return pc;
}

function makeGlow(): PixelCanvas {
  const pc = new PixelCanvas(48, 48);
  const g = pc.ctx.createRadialGradient(24, 24, 1, 24, 24, 24);
  g.addColorStop(0, 'rgba(255,240,180,0.95)');
  g.addColorStop(0.45, 'rgba(255,216,138,0.35)');
  g.addColorStop(1, 'rgba(255,216,138,0)');
  pc.ctx.fillStyle = g;
  pc.ctx.fillRect(0, 0, 48, 48);
  return pc;
}

function makeParticles(): Record<string, PixelCanvas> {
  const rain = new PixelCanvas(3, 9);
  rain.rect(0, 0, 1, 9, 0xbfe0ff, 0.85);
  rain.rect(1, 2, 1, 7, 0x8fc8f0, 0.7);

  const star = new PixelCanvas(7, 7);
  star.rect(3, 0, 1, 7, 0xfff3a1);
  star.rect(0, 3, 7, 1, 0xfff3a1);
  star.px(3, 3, 0xffffff);
  star.px(2, 2, 0xffe066, 0.8);
  star.px(4, 4, 0xffe066, 0.8);

  const leaf = new PixelCanvas(6, 5);
  leaf.ellipse(3, 2.5, 2.6, 1.6, 0x86c95a);
  leaf.px(1, 3, 0x5aa63c);

  const coin = new PixelCanvas(8, 8);
  coin.ellipse(4, 4, 3.4, 3.4, PAL.goldDark);
  coin.ellipse(4, 4, 2.6, 2.6, PAL.gold);
  coin.ellipse(3, 3, 1.2, 1.2, PAL.goldLight);

  const smoke = new PixelCanvas(10, 10);
  smoke.ctx.globalAlpha = 0.5;
  smoke.ellipse(5, 5, 4, 4, 0xdcd6cc);
  smoke.ctx.globalAlpha = 1;

  return { rain, star, leaf, coin, smoke };
}

/* ---------------- 山体 ---------------- */

function makeMountain(variant: number): PixelCanvas {
  const R = 1;
  const H = 88;
  const W = 2 * R * HW * 2 + 24;
  const HGT = H + 2 * R * HH + 26;
  const pc = new PixelCanvas(W, HGT);
  const ox = W / 2;
  const oy = HGT - 14;
  const pt = (u: number, v: number, z: number): Pt => isoProject(ox, oy, u, v, z);
  const rnd = mulberry32(31 + variant * 13);

  const apex = pt(0, 0, H);
  const left = pt(-R, R, 0);
  const front = pt(R, R, 0);
  const right = pt(R, -R, 0);
  const back = pt(-R, -R, 0);

  const rock = [0x7b828d, 0x888f99, 0x6f7580][variant % 3];
  const rockLit = shade(rock, 1.28);
  const rockDark = shade(rock, 0.66);

  // 落地阴影
  pc.ctx.globalAlpha = 0.22;
  pc.poly([left, back, right, front], 0x1a1208);
  pc.ctx.globalAlpha = 1;

  // 草裙：山脚一圈植被，让山"长"在地上而不是浮着
  const grassT = 0.1;
  const gL = pt(-R, R, H * grassT);
  const gF = pt(R, R, H * grassT);
  const gR = pt(R, -R, H * grassT);
  pc.poly([left, gL, gF, front], PAL.grassDark);
  pc.poly([front, gF, gR, right], shade(PAL.grassDark, 0.85));
  // 草丛点
  for (let i = 0; i < 18; i++) {
    const t = 0.1 + rnd() * 0.8;
    const onLeft = rnd() < 0.5;
    const p = onLeft
      ? pt(-R * t, R, H * grassT * (1 - t))
      : pt(R, R * (1 - t), H * grassT * (1 - t));
    pc.line(p[0], p[1], p[0], p[1] - 2 - rnd() * 2, rnd() < 0.5 ? PAL.grassLight : PAL.leaf, 1);
  }

  // 整体轮廓
  pc.poly([gL, apex, gR, front], rock);
  // 左面（受光）
  pc.poly([apex, gL, gF], rockLit);
  // 右面（背光）
  pc.poly([apex, gF, gR], rockDark);

  // 不规则的岩石台地与裂缝
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const z = H * (1 - t) + (rnd() - 0.5) * 4;
    const u = R * t;
    pc.line(...pt(-u, u, z), ...pt(u * (0.7 + rnd() * 0.3), u, z), shade(rock, 0.84), 1, 0.55);
    pc.line(...pt(u, u, z - 2), ...pt(u, -u * (0.6 + rnd() * 0.4), z), shade(rock, 0.58), 1, 0.5);
  }
  // 散落岩块明暗
  for (let i = 0; i < 22; i++) {
    const t = 0.15 + rnd() * 0.75;
    const onLeft = rnd() < 0.5;
    const z = H * (1 - t) + 4;
    const p = onLeft
      ? pt(-R * t * 0.85, R * t * 0.9, z)
      : pt(R * t * 0.9, -R * t * 0.7, z);
    const sz = 1 + rnd() * 2;
    pc.rect(p[0], p[1], sz, 1, onLeft ? shade(rockLit, 1.12) : shade(rockDark, 0.82), 0.75);
  }

  // 山脊
  pc.line(apex[0], apex[1], front[0], front[1], shade(rock, 0.52), 1, 0.7);

  // 雪顶（下沿做成锯齿，不是直线）
  const snowT = 0.62;
  const sApex = apex;
  const sL = pt(-R * (1 - snowT), R * (1 - snowT), H * snowT);
  const sF = pt(R * (1 - snowT), R * (1 - snowT), H * snowT);
  const sR = pt(R * (1 - snowT), -R * (1 - snowT), H * snowT);
  pc.poly([sL, sApex, sF], 0xf7fbfe);
  pc.poly([sApex, sF, sR], 0xd9e6f0);
  // 雪线锯齿
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const u = -R * (1 - snowT) + t * 2 * R * (1 - snowT);
    const p = pt(u, R * (1 - snowT), H * snowT);
    pc.rect(p[0], p[1] - 1, 2, 1 + Math.floor(rnd() * 3), 0xeef4fa, 0.9);
  }
  // 雪坡上几道阴影
  for (let i = 0; i < 5; i++) {
    const t = rnd() * 0.7;
    const p = pt(-R * (1 - snowT) * (1 - t), R * (1 - snowT) * (1 - t), H * (snowT + (1 - snowT) * t));
    pc.px(p[0], p[1], 0xc9d9e8, 0.7);
  }

  // 山脚碎石
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 0.82 + rnd() * 0.5;
    const p = pt(Math.cos(a) * R * rr, Math.sin(a) * R * rr, 0);
    pc.ellipse(p[0], p[1], 1.6 + rnd() * 1.6, 1 + rnd(), shade(rock, 0.9 + rnd() * 0.3));
  }

  pc.strokePoly([left, apex, right, front], PAL.ink, 1, 0.5);
  return pc;
}

/* ---------------- 入口 ---------------- */

export function buildTextures(scene: Phaser.Scene): void {
  const add = (key: string, pc: PixelCanvas) => {
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, pc.canvas);
  };

  add(TEX.tile('grass'), makeGrassTile(101, PAL.grass, PAL.grassLight, PAL.grassDark));
  add(TEX.tile('soil'), makeSoilTile(202));
  add(TEX.tile('path'), makePathTile(303));
  add(TEX.tile('water'), makeWaterTile(404));
  add(TEX.tile('pasture'), makePastureTile(505));
  add(TEX.tile('shallow'), makeShallowTile(606));
  add(TEX.tile('rock'), makeRockTile(707));
  add(TEX.tile('forest'), makeForestTile(808));
  add(TEX.tile('wheatfield'), makeWheatTile(909));
  add(TEX.tile('reed'), makeReedTile(1010));

  for (const id of Object.keys(CROPS) as CropId[]) {
    for (const stage of [1, 2, 3] as const) {
      add(TEX.crop(id, stage), makeCrop(id, stage));
    }
  }

  for (const id of ['chicken', 'sheep', 'cow', 'bee', 'duck'] as AnimalId[]) {
    add(TEX.animal(id), makeAnimal(id));
  }

  for (const id of Object.keys(BUILDINGS) as BuildingId[]) {
    add(TEX.building(id), makeBuilding(id));
  }
  add(TEX.house, makeHouse());
  add(TEX.barn, makeBarn());

  for (let v = 0; v < 3; v++) {
    add(TEX.tree(v), makeTree(v));
    add(TEX.mountain(v), makeMountain(v));
  }
  add(TEX.bush, makeBush());
  add(TEX.rock, makeRock());
  add(TEX.scarecrow, makeScarecrow());
  add(TEX.well, makeWell());
  add(TEX.hay, makeHaybale());
  for (let v = 0; v < 4; v++) add(TEX.flower(v), makeFlower(v));
  add(TEX.lamp, makeLamp());
  add(TEX.sign, makeSign());
  add(TEX.fence(1), makeFence(1));
  add(TEX.fence(-1), makeFence(-1));

  add(TEX.worker(0), makeWorker(0));
  add(TEX.worker(1), makeWorker(1));

  for (const id of Object.keys(SPECIALISTS) as SpecialistId[]) {
    add(TEX.specialist(id, 0), makeSpecialist(id, 0));
    add(TEX.specialist(id, 1), makeSpecialist(id, 1));
  }
  add(TEX.tent, makeTent());
  add(TEX.stake, makeStake());

  add(TEX.shadow, makeShadow());
  add(TEX.glow, makeGlow());

  const parts = makeParticles();
  add(TEX.rain, parts.rain);
  add(TEX.star, parts.star);
  add(TEX.leaf, parts.leaf);
  add(TEX.coin, parts.coin);
  add(TEX.smoke, parts.smoke);
}
