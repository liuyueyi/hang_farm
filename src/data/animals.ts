import type { AnimalId, RawId } from '../core/types';

export interface AnimalDef {
  id: AnimalId;
  name: string;
  icon: string;
  item: RawId;
  interval: number;
  qty: number;
  baseCost: number;
  costGrowth: number;
  max: number;
  unlockEarned: number;
  desc: string;
}

export const ANIMALS: Record<AnimalId, AnimalDef> = {
  chicken: {
    id: 'chicken',
    name: '母鸡',
    icon: '🐔',
    item: 'egg',
    interval: 9,
    qty: 1,
    baseCost: 120,
    costGrowth: 1.32,
    max: 12,
    unlockEarned: 0,
    desc: '咯咯叫着下蛋，最省心的收入来源。'
  },
  sheep: {
    id: 'sheep',
    name: '绵羊',
    icon: '🐑',
    item: 'wool',
    interval: 12,
    qty: 1,
    baseCost: 340,
    costGrowth: 1.34,
    max: 12,
    unlockEarned: 600,
    desc: '毛茸茸的一团，剪下的羊毛送进织布坊。'
  },
  cow: {
    id: 'cow',
    name: '奶牛',
    icon: '🐄',
    item: 'milk',
    interval: 16,
    qty: 1,
    baseCost: 1200,
    costGrowth: 1.36,
    max: 10,
    unlockEarned: 6000,
    desc: '产奶量惊人，乳品厂的核心供给。'
  },
  bee: {
    id: 'bee',
    name: '蜜蜂',
    icon: '🐝',
    item: 'honey',
    interval: 20,
    qty: 1,
    baseCost: 3600,
    costGrowth: 1.4,
    max: 10,
    unlockEarned: 40000,
    desc: '在蜂箱与花田之间忙碌，产出金黄的蜂蜜。'
  },
  duck: {
    id: 'duck',
    name: '鸭子',
    icon: '🦆',
    item: 'duckegg',
    interval: 14,
    qty: 1,
    baseCost: 900,
    costGrowth: 1.35,
    max: 12,
    unlockEarned: 4000,
    desc: '摇摇摆摆地下蛋，奶油坊离不开它。'
  },
  pig: {
    id: 'pig',
    name: '小猪',
    icon: '🐖',
    item: 'pork',
    interval: 26,
    qty: 1,
    baseCost: 24000,
    costGrowth: 1.38,
    max: 12,
    unlockEarned: 4000000,
    desc: '在林地边缘拱来拱去，养肥了能出上好的猪肉。'
  },
  turkey: {
    id: 'turkey',
    name: '火鸡',
    icon: '🦃',
    item: 'turkeyegg',
    interval: 22,
    qty: 1,
    baseCost: 120000,
    costGrowth: 1.4,
    max: 12,
    unlockEarned: 26000000,
    desc: '金穗原野上的贵客，产出的火鸡蛋能卖出好价钱。'
  }
};

/** 野生动物定义（场景装饰，不参与经济） */
export interface WildDef {
  id: import('../core/types').WildId;
  name: string;
  icon: string;
  desc: string;
}

export const WILD_ANIMALS: WildDef[] = [
  { id: 'fox', name: '狐狸', icon: '🦊', desc: '林间最机灵的邻居，偶尔会停在路边看你一眼。' },
  { id: 'deer', name: '小鹿', icon: '🦌', desc: '清晨常在林间空地吃草，受惊时会轻快地跑开。' },
  { id: 'boar', name: '野猪', icon: '🐗', desc: '在树根下翻找蘑菇，别靠得太近。' },
  { id: 'hare', name: '野兔', icon: '🐇', desc: '一眨眼就窜进灌木丛，只在麦田边缘露头。' },
  { id: 'grouse', name: '松鸡', icon: '🐦', desc: '拖着蓝灰色的尾羽，在林下踱步。' }
];

export const ANIMAL_LIST = Object.values(ANIMALS);

/** 原料基础售价（直接卖给集市） */
export const RAW_PRICE: Record<RawId, number> = {
  wheat: 5,
  corn: 13,
  pumpkin: 34,
  starwheat: 90,
  moonberry: 210,
  oat: 16,
  cane: 60,
  egg: 9,
  wool: 13,
  milk: 26,
  honey: 48,
  duckegg: 16,
  pork: 180,
  turkeyegg: 320,
  wood: 22,
  fish: 58,
  meat: 132,
  pelt: 240,
  ore: 390
};

export const RAW_META: Record<
  RawId,
  { name: string; icon: string; kind: 'crop' | 'animal' | 'wood' | 'wild' | 'mineral' }
> = {
  wheat: { name: '小麦', icon: '🌾', kind: 'crop' },
  corn: { name: '玉米', icon: '🌽', kind: 'crop' },
  pumpkin: { name: '南瓜', icon: '🎃', kind: 'crop' },
  starwheat: { name: '星辉麦', icon: '✨', kind: 'crop' },
  moonberry: { name: '月光莓', icon: '🫐', kind: 'crop' },
  oat: { name: '燕麦', icon: '🌾', kind: 'crop' },
  cane: { name: '甘蔗', icon: '🎋', kind: 'crop' },
  egg: { name: '鸡蛋', icon: '🥚', kind: 'animal' },
  wool: { name: '羊毛', icon: '🧶', kind: 'animal' },
  milk: { name: '牛奶', icon: '🥛', kind: 'animal' },
  honey: { name: '蜂蜜', icon: '🍯', kind: 'animal' },
  duckegg: { name: '鸭蛋', icon: '🥚', kind: 'animal' },
  pork: { name: '猪肉', icon: '🥩', kind: 'animal' },
  turkeyegg: { name: '火鸡蛋', icon: '🥚', kind: 'animal' },
  wood: { name: '木材', icon: '🪵', kind: 'wood' },
  fish: { name: '鲜鱼', icon: '🐟', kind: 'wild' },
  meat: { name: '兽肉', icon: '🍖', kind: 'wild' },
  pelt: { name: '兽皮', icon: '🧶', kind: 'wild' },
  ore: { name: '矿石', icon: '🪨', kind: 'mineral' }
};
