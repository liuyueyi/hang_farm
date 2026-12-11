import type { CropId } from '../core/types';

export interface CropArt {
  stem: number;
  leaf: number;
  leafLight: number;
  fruit: number;
  fruitLight: number;
}

export interface CropDef {
  id: CropId;
  name: string;
  icon: string;
  grow: number;
  yield: number;
  price: number;
  unlockEarned: number;
  art: CropArt;
  desc: string;
}

export const CROPS: Record<CropId, CropDef> = {
  wheat: {
    id: 'wheat',
    name: '小麦',
    icon: '🌾',
    grow: 6,
    yield: 2,
    price: 5,
    unlockEarned: 0,
    art: { stem: 0x9c8b3f, leaf: 0x8fbf4a, leafLight: 0xc3e07a, fruit: 0xe6c65a, fruitLight: 0xffe89a },
    desc: '最踏实的口粮，面包坊的原料。'
  },
  corn: {
    id: 'corn',
    name: '玉米',
    icon: '🌽',
    grow: 14,
    yield: 2,
    price: 13,
    unlockEarned: 200,
    art: { stem: 0x5f8f3a, leaf: 0x74b34a, leafLight: 0xa8d86a, fruit: 0xf0c246, fruitLight: 0xffe07a },
    desc: '高高的秸秆，金黄的果穗。'
  },
  pumpkin: {
    id: 'pumpkin',
    name: '南瓜',
    icon: '🎃',
    grow: 30,
    yield: 3,
    price: 34,
    unlockEarned: 1500,
    art: { stem: 0x4f7a34, leaf: 0x5f9a40, leafLight: 0x8ec464, fruit: 0xe0762c, fruitLight: 0xffa44e },
    desc: '沉甸甸的秋日馈赠，罐头厂的宠儿。'
  },
  starwheat: {
    id: 'starwheat',
    name: '星辉麦',
    icon: '✨',
    grow: 62,
    yield: 3,
    price: 90,
    unlockEarned: 12000,
    art: { stem: 0x4a6d8c, leaf: 0x5f8fbf, leafLight: 0xa8d4f0, fruit: 0x8fd6ff, fruitLight: 0xe0f6ff },
    desc: '在星夜下泛着微光的麦穗。'
  },
  moonberry: {
    id: 'moonberry',
    name: '月光莓',
    icon: '🫐',
    grow: 115,
    yield: 4,
    price: 210,
    unlockEarned: 100000,
    art: { stem: 0x4a3f6d, leaf: 0x6a5f9a, leafLight: 0xa79cd6, fruit: 0x9b7ede, fruitLight: 0xd6c4ff },
    desc: '只在月光下成熟的浆果，甜得发苦。'
  },
  oat: {
    id: 'oat',
    name: '燕麦',
    icon: '🌾',
    grow: 20,
    yield: 3,
    price: 16,
    unlockEarned: 900,
    art: { stem: 0xa89448, leaf: 0x9cc25a, leafLight: 0xd0e890, fruit: 0xdcc882, fruitLight: 0xfff0c0 },
    desc: '纤细的穗子在风里摇，磨坊的好料子。'
  },
  cane: {
    id: 'cane',
    name: '甘蔗',
    icon: '🎋',
    grow: 48,
    yield: 3,
    price: 60,
    unlockEarned: 30000,
    art: { stem: 0x7a9a3c, leaf: 0x8fc04a, leafLight: 0xc8e07a, fruit: 0xb8a04a, fruitLight: 0xe8d080 },
    desc: '一节一节往上蹿，榨出来的糖能甜一整个冬天。'
  }
};

export const CROP_LIST = Object.values(CROPS);
