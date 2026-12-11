import type { BuildingId, GoodId, ItemId } from '../core/types';

export interface GoodDef {
  id: GoodId;
  name: string;
  icon: string;
  price: number;
  desc: string;
  /** 二阶以上加工品，用于 UI 分组 */
  tier: 1 | 2 | 3;
}

export const GOODS: Record<GoodId, GoodDef> = {
  // ---- 一阶：单原料直接加工 ----
  bread: { id: 'bread', name: '面包', icon: '🍞', price: 40, desc: '刚出炉的麦香，镇长的最爱。', tier: 1 },
  cloth: { id: 'cloth', name: '毛呢', icon: '🧥', price: 95, desc: '厚实保暖，裁缝铺抢着收。', tier: 1 },
  cheese: { id: 'cheese', name: '奶酪', icon: '🧀', price: 260, desc: '陈年的浓郁风味。', tier: 1 },
  honeyjar: { id: 'honeyjar', name: '蜜罐', icon: '🍯', price: 640, desc: '装进陶罐的琥珀色阳光。', tier: 1 },
  jam: { id: 'jam', name: '果酱罐头', icon: '🥫', price: 430, desc: '秋日南瓜与玉米的甜。', tier: 1 },
  oatmeal: { id: 'oatmeal', name: '燕麦片', icon: '🥣', price: 110, desc: '压扁的燕麦，煮开就是一碗暖粥。', tier: 1 },
  sugar: { id: 'sugar', name: '砂糖', icon: '🍬', price: 320, desc: '熬煮、结晶、晾干，甜得发亮。', tier: 1 },
  butter: { id: 'butter', name: '黄油', icon: '🧈', price: 260, desc: '奶香浓郁，抹在面包上刚好。', tier: 1 },

  // ---- 二阶：成品 + 原料 → 更高成品 ----
  outfit: { id: 'outfit', name: '成衣', icon: '👕', price: 340, desc: '毛呢裁成的衣裳，赶集的体面。', tier: 2 },
  ale: { id: 'ale', name: '麦酒', icon: '🍺', price: 1800, desc: '燕麦与砂糖发酵的琥珀色泡沫。', tier: 2 },

  // ---- 野味与矿脉：猎人/渔夫/矿工的产出加工 ----
  smokedmeat: { id: 'smokedmeat', name: '熏兽肉', icon: '🥓', price: 560, desc: '果木慢熏，林间猎人的招牌。', tier: 2 },
  fishcan: { id: 'fishcan', name: '鱼罐头', icon: '🐠', price: 420, desc: '池塘鲜鱼封进铁罐，能存到明年。', tier: 2 },
  ingot: { id: 'ingot', name: '铁锭', icon: '⚙️', price: 1500, desc: '矿石与木炭烧出的沉甸甸一块。', tier: 3 },

  // ---- 三阶：顶级 ----
  starcake: { id: 'starcake', name: '星辉蛋糕', icon: '🎂', price: 1250, desc: '吃一口能看见银河的蛋糕。', tier: 1 },
  starstone: { id: 'starstone', name: '星石', icon: '💎', price: 5600, desc: '蛋糕里结出的结晶，据说能许愿。', tier: 3 }
};

export const GOOD_LIST = Object.values(GOODS);

export interface RecipeInput {
  id: ItemId;
  qty: number;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  icon: string;
  inputs: RecipeInput[];
  craftTime: number;
  output: GoodId;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  unlockEarned: number;
  desc: string;
  /** 需要的地图等级：0 初始地图，1 溪畔牧场，2 星辉庄园 */
  needTier: number;
  /** 美术配色 */
  art: { wall: number; wallDark: number; roof: number; roofDark: number; accent: number };
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  /* ================= 第一阶：初始地图 6 座 ================= */
  bakery: {
    id: 'bakery',
    name: '面包坊',
    icon: '🍞',
    inputs: [{ id: 'wheat', qty: 2 }],
    craftTime: 5,
    output: 'bread',
    baseCost: 180,
    costGrowth: 1.55,
    maxLevel: 25,
    unlockEarned: 0,
    needTier: 0,
    desc: '小麦进，面包出。牧场经济的第一台发动机。',
    art: { wall: 0xf2dfb8, wallDark: 0xcfb78c, roof: 0xd0564a, roofDark: 0xa03a32, accent: 0xffd88a }
  },
  loom: {
    id: 'loom',
    name: '织布坊',
    icon: '🧵',
    inputs: [{ id: 'wool', qty: 3 }],
    craftTime: 8,
    output: 'cloth',
    baseCost: 720,
    costGrowth: 1.55,
    maxLevel: 25,
    unlockEarned: 800,
    needTier: 0,
    desc: '羊毛纺成线，线织成布。',
    art: { wall: 0xeae2cd, wallDark: 0xc2b696, roof: 0xb8583f, roofDark: 0x8c3d2a, accent: 0xa8d4f0 }
  },
  dairy: {
    id: 'dairy',
    name: '乳品厂',
    icon: '🧀',
    inputs: [{ id: 'milk', qty: 3 }],
    craftTime: 10,
    output: 'cheese',
    baseCost: 4200,
    costGrowth: 1.58,
    maxLevel: 25,
    unlockEarned: 8000,
    needTier: 0,
    desc: '鲜奶在木桶里慢慢发酵成金黄奶酪。',
    art: { wall: 0xf4efe0, wallDark: 0xd2c9b0, roof: 0xc96a48, roofDark: 0x9c4a30, accent: 0xe8d98a }
  },
  apiary: {
    id: 'apiary',
    name: '蜂坊',
    icon: '🍯',
    inputs: [{ id: 'honey', qty: 3 }],
    craftTime: 12,
    output: 'honeyjar',
    baseCost: 26000,
    costGrowth: 1.6,
    maxLevel: 25,
    unlockEarned: 50000,
    needTier: 0,
    desc: '把蜂蜜装进陶罐，封存整个夏天。',
    art: { wall: 0xf2ddae, wallDark: 0xcfb782, roof: 0xcf9440, roofDark: 0xa0701f, accent: 0xffe89a }
  },
  cannery: {
    id: 'cannery',
    name: '罐头厂',
    icon: '🥫',
    inputs: [
      { id: 'pumpkin', qty: 2 },
      { id: 'corn', qty: 2 }
    ],
    craftTime: 14,
    output: 'jam',
    baseCost: 140000,
    costGrowth: 1.62,
    maxLevel: 25,
    unlockEarned: 250000,
    needTier: 0,
    desc: '南瓜与玉米的黄金组合，能存一整个冬天。',
    art: { wall: 0xdbc3a3, wallDark: 0xb29c7a, roof: 0xa85438, roofDark: 0x7d3826, accent: 0xffb86b }
  },
  starworks: {
    id: 'starworks',
    name: '星辉工坊',
    icon: '🎂',
    inputs: [
      { id: 'starwheat', qty: 2 },
      { id: 'moonberry', qty: 1 }
    ],
    craftTime: 18,
    output: 'starcake',
    baseCost: 1200000,
    costGrowth: 1.65,
    maxLevel: 25,
    unlockEarned: 2000000,
    needTier: 0,
    desc: '把星光揉进面团。传说吃过的人不会变老。',
    art: { wall: 0xcfc6e8, wallDark: 0xa79cce, roof: 0x7a5fbf, roofDark: 0x553f96, accent: 0xd6c4ff }
  },

  /* ================= 第二阶：溪畔牧场解锁 3 座 ================= */
  mill: {
    id: 'mill',
    name: '磨坊',
    icon: '🌾',
    inputs: [{ id: 'oat', qty: 3 }],
    craftTime: 7,
    output: 'oatmeal',
    baseCost: 620,
    costGrowth: 1.55,
    maxLevel: 25,
    unlockEarned: 900,
    needTier: 1,
    desc: '风车转起来，燕麦压成片。',
    art: { wall: 0xf0e4c4, wallDark: 0xcbb894, roof: 0xb8623f, roofDark: 0x8e4227, accent: 0xffe0a0 }
  },
  creamery: {
    id: 'creamery',
    name: '奶油坊',
    icon: '🧈',
    inputs: [
      { id: 'milk', qty: 4 },
      { id: 'duckegg', qty: 2 }
    ],
    craftTime: 11,
    output: 'butter',
    baseCost: 9800,
    costGrowth: 1.58,
    maxLevel: 25,
    unlockEarned: 12000,
    needTier: 1,
    desc: '牛奶与鸭蛋搅打成金黄的一块。',
    art: { wall: 0xf6eedd, wallDark: 0xd4c8ae, roof: 0xd4845a, roofDark: 0xa65c34, accent: 0xffeeb8 }
  },
  tailor: {
    id: 'tailor',
    name: '裁缝铺',
    icon: '👕',
    inputs: [{ id: 'cloth', qty: 2 }],
    craftTime: 12,
    output: 'outfit',
    baseCost: 24000,
    costGrowth: 1.6,
    maxLevel: 25,
    unlockEarned: 30000,
    needTier: 1,
    desc: '把毛呢裁成合身的衣裳。',
    art: { wall: 0xe8dcc8, wallDark: 0xc0b096, roof: 0xa8503e, roofDark: 0x7e3628, accent: 0xc8e0ff }
  },

  /* ================= 第三阶：星辉庄园解锁 3 座 ================= */
  sugarhouse: {
    id: 'sugarhouse',
    name: '榨糖厂',
    icon: '🍬',
    inputs: [{ id: 'cane', qty: 3 }],
    craftTime: 13,
    output: 'sugar',
    baseCost: 38000,
    costGrowth: 1.6,
    maxLevel: 25,
    unlockEarned: 60000,
    needTier: 2,
    desc: '甘蔗压出汁，熬成晶亮的砂糖。',
    art: { wall: 0xf4e8cc, wallDark: 0xd0be9a, roof: 0xc46a40, roofDark: 0x96482a, accent: 0xfff0c8 }
  },
  tavern: {
    id: 'tavern',
    name: '酒馆',
    icon: '🍺',
    inputs: [
      { id: 'oatmeal', qty: 2 },
      { id: 'sugar', qty: 2 }
    ],
    craftTime: 16,
    output: 'ale',
    baseCost: 220000,
    costGrowth: 1.62,
    maxLevel: 25,
    unlockEarned: 400000,
    needTier: 2,
    desc: '燕麦与砂糖在木桶里变成琥珀色的泡沫。',
    art: { wall: 0xe0c8a4, wallDark: 0xb8a080, roof: 0x9a4438, roofDark: 0x6e2c24, accent: 0xffc46b }
  },
  observatory: {
    id: 'observatory',
    name: '观星台',
    icon: '🔭',
    inputs: [
      { id: 'starcake', qty: 1 },
      { id: 'sugar', qty: 2 }
    ],
    craftTime: 22,
    output: 'starstone',
    baseCost: 6000000,
    costGrowth: 1.66,
    maxLevel: 25,
    unlockEarned: 9000000,
    needTier: 2,
    desc: '在蛋糕的结晶里读星象，凝出会许愿的石头。',
    art: { wall: 0xcac2e6, wallDark: 0xa298cc, roof: 0x5f4aa8, roofDark: 0x3f3080, accent: 0xd6c4ff }
  },

  /* ================= 第四阶：野味 / 渔获 / 矿脉（翠林与金穗解锁） ================= */
  smokehouse: {
    id: 'smokehouse',
    name: '熏肉坊',
    icon: '🥓',
    inputs: [{ id: 'meat', qty: 2 }],
    craftTime: 12,
    output: 'smokedmeat',
    baseCost: 320000,
    costGrowth: 1.62,
    maxLevel: 25,
    unlockEarned: 600000,
    needTier: 3,
    desc: '猎人带回的兽肉挂在梁上，用果木慢慢熏成琥珀色。',
    art: { wall: 0xe2c9a6, wallDark: 0xb9a07c, roof: 0x8f4a33, roofDark: 0x66301f, accent: 0xffbe7a }
  },
  fishery: {
    id: 'fishery',
    name: '鱼罐头厂',
    icon: '🐠',
    inputs: [{ id: 'fish', qty: 3 }],
    craftTime: 11,
    output: 'fishcan',
    baseCost: 380000,
    costGrowth: 1.62,
    maxLevel: 25,
    unlockEarned: 800000,
    needTier: 3,
    desc: '渔夫从池塘提回一桶鲜鱼，去骨、腌渍、封罐。',
    art: { wall: 0xd8e4e6, wallDark: 0xafbfc4, roof: 0x3f7f8f, roofDark: 0x2a5a68, accent: 0x9fe0ea }
  },
  forge: {
    id: 'forge',
    name: '锻造坊',
    icon: '⚙️',
    inputs: [
      { id: 'ore', qty: 2 },
      { id: 'wood', qty: 2 }
    ],
    craftTime: 18,
    output: 'ingot',
    baseCost: 26000000,
    costGrowth: 1.64,
    maxLevel: 25,
    unlockEarned: 40000000,
    needTier: 4,
    desc: '矿工凿出的矿石配上木材烧成的炭，熔成一炉铁水。',
    art: { wall: 0xb9a99a, wallDark: 0x8d7d70, roof: 0x5a4a44, roofDark: 0x3a2f2b, accent: 0xff9a4a }
  }
};

export const BUILDING_LIST = Object.values(BUILDINGS);

/** 按解锁门槛排序，用于面板展示与地图槽位分配 */
export const BUILDINGS_BY_UNLOCK: BuildingId[] = (Object.keys(BUILDINGS) as BuildingId[]).sort(
  (a, b) => BUILDINGS[a].unlockEarned - BUILDINGS[b].unlockEarned
);
