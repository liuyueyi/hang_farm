import type { PerkId } from '../core/types';

export interface PerkDef {
  id: PerkId;
  name: string;
  icon: string;
  max: number;
  baseCost: number;
  costGrowth: number;
  desc: string;
  /** 返回该等级下的效果文案 */
  effect: (lv: number) => string;
}

export const PERKS: Record<PerkId, PerkDef> = {
  yield: {
    id: 'yield',
    name: '丰收祝福',
    icon: '🌾',
    max: 25,
    baseCost: 2,
    costGrowth: 1.42,
    desc: '所有产出（作物、畜产、加工品）价值提升',
    effect: (lv) => `全局产出 +${(lv * 15).toFixed(0)}%`
  },
  haste: {
    id: 'haste',
    name: '星灵疾行',
    icon: '💨',
    max: 15,
    baseCost: 2,
    costGrowth: 1.48,
    desc: '牧场精灵移动与劳作速度提升',
    effect: (lv) => `工人速度 +${(lv * 20).toFixed(0)}%`
  },
  fertile: {
    id: 'fertile',
    name: '沃土之赐',
    icon: '🌱',
    max: 15,
    baseCost: 3,
    costGrowth: 1.5,
    desc: '作物与牲畜的自然生长速度提升',
    effect: (lv) => `生长速度 +${(lv * 10).toFixed(0)}%`
  },
  trade: {
    id: 'trade',
    name: '商路通达',
    icon: '🪙',
    max: 15,
    baseCost: 3,
    costGrowth: 1.5,
    desc: '所有商品与订单的金币收益提升',
    effect: (lv) => `售价 +${(lv * 10).toFixed(0)}%`
  },
  craft: {
    id: 'craft',
    name: '匠心独运',
    icon: '⚒️',
    max: 15,
    baseCost: 3,
    costGrowth: 1.55,
    desc: '工坊加工速度提升',
    effect: (lv) => `加工速度 +${(lv * 12).toFixed(0)}%`
  },
  offline: {
    id: 'offline',
    name: '星辉余韵',
    icon: '🌙',
    max: 8,
    baseCost: 3,
    costGrowth: 1.9,
    desc: '离线挂机结算的时间上限延长',
    effect: (lv) => `离线上限 ${8 + lv * 2} 小时`
  },
  capital: {
    id: 'capital',
    name: '初始资本',
    icon: '💰',
    max: 10,
    baseCost: 4,
    costGrowth: 1.8,
    desc: '每次转生后的起始金币增加',
    effect: (lv) => `起始金币 ${60 + lv * 500}`
  }
};

export const PERK_LIST = Object.values(PERKS);

export function perkCost(id: PerkId, lv: number): number {
  const def = PERKS[id];
  return Math.ceil(def.baseCost * Math.pow(def.costGrowth, lv));
}
