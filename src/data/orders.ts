import type { ItemId } from '../core/types';

export interface OrderTpl {
  id: string;
  name: string;
  kind: 'item' | 'good';
  item: ItemId;
  qty: number;
  gold: number;
  stars: number;
  weight: number;
  minPrestige: number;
  /** 该订单出现所需的解锁金币（终身累计） */
  minEarned: number;
}

export const ORDER_TPLS: OrderTpl[] = [
  { id: 'o_wheat', name: '农庄备粮', kind: 'item', item: 'wheat', qty: 24, gold: 190, stars: 0, weight: 10, minPrestige: 0, minEarned: 0 },
  { id: 'o_wheat2', name: '面粉储备', kind: 'item', item: 'wheat', qty: 40, gold: 340, stars: 0, weight: 6, minPrestige: 0, minEarned: 0 },
  { id: 'o_egg', name: '清晨鸡蛋', kind: 'item', item: 'egg', qty: 12, gold: 180, stars: 0, weight: 9, minPrestige: 0, minEarned: 0 },
  { id: 'o_egg2', name: '蛋糕房订单', kind: 'item', item: 'egg', qty: 20, gold: 320, stars: 0, weight: 5, minPrestige: 0, minEarned: 0 },
  { id: 'o_bread', name: '镇长面包单', kind: 'good', item: 'bread', qty: 3, gold: 430, stars: 0, weight: 7, minPrestige: 0, minEarned: 0 },
  { id: 'o_wool', name: '牧场绒毛', kind: 'item', item: 'wool', qty: 10, gold: 300, stars: 0, weight: 8, minPrestige: 0, minEarned: 400 },
  { id: 'o_corn', name: '集市鲜货', kind: 'item', item: 'corn', qty: 16, gold: 420, stars: 0, weight: 8, minPrestige: 0, minEarned: 600 },
  { id: 'o_milk', name: '清晨鲜奶', kind: 'item', item: 'milk', qty: 8, gold: 480, stars: 0, weight: 7, minPrestige: 0, minEarned: 3000 },
  { id: 'o_pumpkin', name: '秋日南瓜', kind: 'item', item: 'pumpkin', qty: 10, gold: 760, stars: 0, weight: 6, minPrestige: 0, minEarned: 2000 },
  { id: 'o_cloth', name: '裁缝毛呢单', kind: 'good', item: 'cloth', qty: 3, gold: 860, stars: 1, weight: 5, minPrestige: 0, minEarned: 1200 },
  { id: 'o_honey', name: '蜜糖订单', kind: 'item', item: 'honey', qty: 6, gold: 1100, stars: 0, weight: 5, minPrestige: 0, minEarned: 20000 },
  { id: 'o_cheese', name: '奶酪拼盘', kind: 'good', item: 'cheese', qty: 3, gold: 2200, stars: 1, weight: 4, minPrestige: 0, minEarned: 9000 },
  { id: 'o_honeyjar', name: '蜂蜜礼盒', kind: 'good', item: 'honeyjar', qty: 2, gold: 3600, stars: 1, weight: 3, minPrestige: 1, minEarned: 60000 },
  { id: 'o_jam', name: '果酱罐头', kind: 'good', item: 'jam', qty: 2, gold: 5800, stars: 1, weight: 3, minPrestige: 1, minEarned: 200000 },
  { id: 'o_starcake', name: '星辉蛋糕', kind: 'good', item: 'starcake', qty: 1, gold: 9800, stars: 2, weight: 2, minPrestige: 2, minEarned: 800000 },
  { id: 'o_oatmeal', name: '燕麦早餐', kind: 'good', item: 'oatmeal', qty: 16, gold: 1500, stars: 0, weight: 6, minPrestige: 0, minEarned: 1500 },
  { id: 'o_duckegg', name: '鸭蛋礼盒', kind: 'item', item: 'duckegg', qty: 15, gold: 520, stars: 0, weight: 7, minPrestige: 0, minEarned: 5000 },
  { id: 'o_pork', name: '林地猪肉', kind: 'item', item: 'pork', qty: 18, gold: 3200, stars: 1, weight: 6, minPrestige: 0, minEarned: 4000000 },
  { id: 'o_turkeyegg', name: '火鸡蛋篮', kind: 'item', item: 'turkeyegg', qty: 16, gold: 5600, stars: 1, weight: 5, minPrestige: 0, minEarned: 26000000 },
  { id: 'o_sugar', name: '砂糖订单', kind: 'good', item: 'sugar', qty: 10, gold: 3400, stars: 0, weight: 5, minPrestige: 1, minEarned: 80000 },
  { id: 'o_outfit', name: '裁缝成衣', kind: 'good', item: 'outfit', qty: 3, gold: 2100, stars: 1, weight: 4, minPrestige: 1, minEarned: 45000 },
  { id: 'o_ale', name: '酒馆麦酒', kind: 'good', item: 'ale', qty: 2, gold: 7900, stars: 1, weight: 3, minPrestige: 2, minEarned: 500000 },
  { id: 'o_starstone', name: '星石许愿', kind: 'good', item: 'starstone', qty: 1, gold: 24000, stars: 3, weight: 2, minPrestige: 3, minEarned: 12000000 },

  // ---- 野味 / 渔获 / 矿脉（专职精灵与四阶工坊） ----
  { id: 'o_wood', name: '开荒木料', kind: 'item', item: 'wood', qty: 20, gold: 620, stars: 0, weight: 6, minPrestige: 0, minEarned: 400 },
  { id: 'o_wood2', name: '建材订单', kind: 'item', item: 'wood', qty: 45, gold: 1500, stars: 0, weight: 4, minPrestige: 0, minEarned: 8000 },
  { id: 'o_fish', name: '清晨鲜鱼', kind: 'item', item: 'fish', qty: 14, gold: 1400, stars: 0, weight: 6, minPrestige: 0, minEarned: 5000 },
  { id: 'o_fishcan', name: '渔获罐头', kind: 'good', item: 'fishcan', qty: 4, gold: 3200, stars: 1, weight: 4, minPrestige: 0, minEarned: 900000 },
  { id: 'o_meat', name: '林间兽肉', kind: 'item', item: 'meat', qty: 12, gold: 2900, stars: 0, weight: 6, minPrestige: 0, minEarned: 4000000 },
  { id: 'o_pelt', name: '完整兽皮', kind: 'item', item: 'pelt', qty: 8, gold: 3600, stars: 1, weight: 4, minPrestige: 0, minEarned: 6000000 },
  { id: 'o_smokedmeat', name: '熏肉宴席', kind: 'good', item: 'smokedmeat', qty: 6, gold: 7200, stars: 1, weight: 4, minPrestige: 0, minEarned: 12000000 },
  { id: 'o_ore', name: '矿脉样本', kind: 'item', item: 'ore', qty: 10, gold: 6800, stars: 1, weight: 5, minPrestige: 0, minEarned: 20000000 },
  { id: 'o_ingot', name: '锻造铁锭', kind: 'good', item: 'ingot', qty: 3, gold: 12000, stars: 2, weight: 3, minPrestige: 0, minEarned: 60000000 }
];

export const ORDER_BY_ID = new Map(ORDER_TPLS.map((t) => [t.id, t]));

/** 订单数量随转生次数增长，避免后期订单失去意义 */
export function orderQty(tpl: OrderTpl, prestige: number): number {
  return Math.max(1, Math.round(tpl.qty * (1 + prestige * 0.35)));
}

/** 订单金币随转生次数增长 */
export function orderGold(tpl: OrderTpl, prestige: number): number {
  return Math.round(tpl.gold * (1 + prestige * 1.1));
}
