import type { GameState } from '../core/types';
import { MAX_TIER } from './layout';

/* ============================================================
   动态目标引导

   按玩家实际进度给出「下一步做什么」，而不是一次性教程。
   判定全部基于现有 state 字段，不需要新增存档字段。
   ============================================================ */

export type GoalAction =
  | 'harvest'
  | 'orders'
  | 'plot'
  | 'worker'
  | 'specialist'
  | 'building'
  | 'animal'
  | 'territory'
  | 'prestige'
  | 'market';

export interface GuideGoal {
  id: string;
  icon: string;
  title: string;
  detail: string;
  hint: string;
  action: GoalAction;
  actionLabel: string;
  target: (s: GameState) => number;
  value: (s: GameState) => number;
}

const animalKinds = (s: GameState) => new Set(s.animals.map((a) => a.type)).size;

export const GUIDE_GOALS: GuideGoal[] = [
  {
    id: 'harvest3',
    icon: '🌾',
    title: '收获 3 次作物',
    detail: '点击牧场里金黄色的成熟农田',
    hint: '先点一块地收获，空地会自动种上当前选中的作物',
    action: 'harvest',
    actionLabel: '找成熟农田',
    target: () => 3,
    value: (s) => s.stats.harvested
  },
  {
    id: 'order1',
    icon: '📜',
    title: '交付第一笔订单',
    detail: '订单凑齐后，点右侧绿色「交付」按钮',
    hint: '订单比直接卖原料更值钱，是前期金币的主要来源',
    action: 'orders',
    actionLabel: '看订单',
    target: () => 1,
    value: (s) => s.stats.orders
  },
  {
    id: 'plot6',
    icon: '🌱',
    title: '开垦到 6 块农田',
    detail: '更多农田 = 更多作物 = 更高产能',
    hint: '农田越多，精灵搬运和工坊加工就越忙',
    action: 'plot',
    actionLabel: '扩建一块',
    target: () => 6,
    value: (s) => s.plots.length
  },
  {
    id: 'worker2',
    icon: '✨',
    title: '雇佣 2 名搬运精灵',
    detail: '让精灵自动把仓库里的原料送进工坊',
    hint: '精灵数量决定同时能跑几条生产线',
    action: 'worker',
    actionLabel: '雇佣精灵',
    target: () => 2,
    value: (s) => s.workers.length
  },
  {
    id: 'pioneer',
    icon: '🪓',
    title: '招募开荒精灵',
    detail: '常驻营地伐木，还能给扩张打折',
    hint: '开荒精灵每级让领地扩张便宜 5%',
    action: 'specialist',
    actionLabel: '招募开荒',
    target: () => 1,
    value: (s) => s.specialists.pioneer.level
  },
  {
    id: 'building3',
    icon: '🏗️',
    title: '建成 3 座工坊',
    detail: '把原料加工成更值钱的成品',
    hint: '织布坊、乳品厂这些二阶工坊收益更高',
    action: 'building',
    actionLabel: '开工坊',
    target: () => 3,
    value: (s) => s.buildings.length
  },
  {
    id: 'animal3',
    icon: '🐄',
    title: '养 3 种牲畜',
    detail: '鸡蛋、羊毛、牛奶都能直接卖或加工',
    hint: '点牲畜可以抚摸，加快下一次产出',
    action: 'animal',
    actionLabel: '买牲畜',
    target: () => 3,
    value: animalKinds
  },
  {
    id: 'tier2',
    icon: '🏞️',
    title: '扩张到溪畔牧场',
    detail: '解锁湖泊、河流与新的工坊位',
    hint: '点击地图东南角的开荒营地木牌也能扩张',
    action: 'territory',
    actionLabel: '看领地',
    target: () => 2,
    value: (s) => s.mapTier + 1
  },
  {
    id: 'fisher',
    icon: '🎣',
    title: '招募渔夫精灵',
    detail: '湖泊边常驻捕鱼，鲜鱼可做罐头',
    hint: '新地图的动物与矿石订单利润很高',
    action: 'specialist',
    actionLabel: '招募渔夫',
    target: () => 1,
    value: (s) => s.specialists.fisher.level
  },
  {
    id: 'prestige',
    icon: '🎪',
    title: '举办一次庆典',
    detail: '转生换取星光，点亮永久天赋',
    hint: '星光永久保留，重开牧场后依然生效',
    action: 'prestige',
    actionLabel: '看庆典',
    target: () => 1,
    value: (s) => s.prestige
  },
  {
    id: 'allTiers',
    icon: '🌍',
    title: '开垦全部五级领地',
    detail: '金穗原野 · 32×22 的完整牧场',
    hint: '满级后开荒精灵会专心伐木，木料依然值钱',
    action: 'territory',
    actionLabel: '看领地',
    target: () => MAX_TIER + 1,
    value: (s) => s.mapTier + 1
  }
];

export interface ActiveGoal {
  goal: GuideGoal;
  index: number;
  value: number;
  target: number;
  done: boolean;
}

/** 取当前第一个未完成的目标；全部完成时返回最后一个（done=true） */
export function activeGoal(s: GameState): ActiveGoal | null {
  if (!GUIDE_GOALS.length) return null;
  for (let i = 0; i < GUIDE_GOALS.length; i++) {
    const goal = GUIDE_GOALS[i];
    const target = goal.target(s);
    const value = goal.value(s);
    if (value < target) return { goal, index: i, value, target, done: false };
  }
  const last = GUIDE_GOALS[GUIDE_GOALS.length - 1];
  return { goal: last, index: GUIDE_GOALS.length, value: last.value(s), target: last.target(s), done: true };
}
