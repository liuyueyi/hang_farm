import type { RawId, SpecialistId } from '../core/types';

/* ============================================================
   专职精灵
   与「牧场精灵」不同，他们不搬运货物，而是常驻在某个据点
   持续采集：开荒者伐木、猎人狩猎、渔夫捕鱼、矿工凿矿。
   ============================================================ */

export type WorkKind = 'frontier' | 'forest' | 'water' | 'rock';

export interface SpecialistDef {
  id: SpecialistId;
  name: string;
  role: string;
  icon: string;
  desc: string;
  /** 常驻据点的类型，决定他站在地图的哪个位置 */
  work: WorkKind;
  /** 主产物 */
  item: RawId;
  /** 副产物：每 every 次采集额外掉落一次 */
  extra?: { id: RawId; every: number };
  /** 基础采集周期（秒） */
  interval: number;
  qty: number;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  /** 需要的地图等级 */
  needTier: number;
  unlockEarned: number;
  hint: string;
  /** 程序化绘制用的配色 */
  art: {
    hat: number;
    hatDark: number;
    cloth: number;
    clothDark: number;
    tool: number;
    accent: number;
  };
}

export const SPECIALISTS: Record<SpecialistId, SpecialistDef> = {
  pioneer: {
    id: 'pioneer',
    name: '开荒精灵',
    role: '开拓者',
    icon: '🪓',
    desc: '扛着斧头站在牧场边界，砍倒荒野的树，替你把地图往外推一格。',
    work: 'frontier',
    item: 'wood',
    interval: 8,
    qty: 1,
    baseCost: 300,
    costGrowth: 2.3,
    maxLevel: 5,
    needTier: 0,
    unlockEarned: 0,
    hint: '每级降低 5% 领地扩张花费（最高 25%），并把木材送进仓库',
    art: { hat: 0xd9772f, hatDark: 0xa8541c, cloth: 0x9a6a3c, clothDark: 0x6f4a26, tool: 0xb8c2cc, accent: 0xffd08a }
  },
  fisher: {
    id: 'fisher',
    name: '渔夫精灵',
    role: '捕鱼人',
    icon: '🎣',
    desc: '蹲在池塘边甩竿，一有鱼汛就提着桶往回跑。',
    work: 'water',
    item: 'fish',
    interval: 10,
    qty: 1,
    baseCost: 4800,
    costGrowth: 2.25,
    maxLevel: 5,
    needTier: 1,
    unlockEarned: 3000,
    hint: '在池塘/湖泊边捕鱼，鲜鱼可卖给集市或做成鱼罐头',
    art: { hat: 0x4a7fa8, hatDark: 0x2f5a7c, cloth: 0x63b6d6, clothDark: 0x3f8aa8, tool: 0x8a5a34, accent: 0xd8f0ff }
  },
  hunter: {
    id: 'hunter',
    name: '猎人精灵',
    role: '林间猎手',
    icon: '🏹',
    desc: '在古树林里追踪野鹿与野猪，带回兽肉和完整的兽皮。',
    work: 'forest',
    item: 'meat',
    extra: { id: 'pelt', every: 3 },
    interval: 12,
    qty: 1,
    baseCost: 2400000,
    costGrowth: 2.3,
    maxLevel: 5,
    needTier: 3,
    unlockEarned: 3000000,
    hint: '兽肉送进熏肉坊，每 3 次狩猎额外获得 1 张兽皮',
    art: { hat: 0x3f6b3a, hatDark: 0x284a26, cloth: 0x7a8f4a, clothDark: 0x4f6330, tool: 0x9a6a3c, accent: 0xd9e8a8 }
  },
  miner: {
    id: 'miner',
    name: '矿工精灵',
    role: '凿石人',
    icon: '⛏️',
    desc: '在山脚凿开岩层，把沉甸甸的矿石背回牧场。',
    work: 'rock',
    item: 'ore',
    interval: 15,
    qty: 1,
    baseCost: 700000,
    costGrowth: 2.3,
    maxLevel: 5,
    needTier: 2,
    unlockEarned: 1200000,
    hint: '矿石与木材在锻造坊熔成铁锭，是后期的高价货',
    art: { hat: 0xf2c33c, hatDark: 0xc2921c, cloth: 0x8d7d6a, clothDark: 0x5f5245, tool: 0x9aa4ae, accent: 0xffe89a }
  }
};

export const SPECIALIST_LIST: SpecialistDef[] = [
  SPECIALISTS.pioneer,
  SPECIALISTS.fisher,
  SPECIALISTS.miner,
  SPECIALISTS.hunter
];

/** 每级采集速度加成 */
export const SPECIALIST_LEVEL_SPEED = 0.35;
/** 开荒精灵每级提供的扩张折扣 */
export const PIONEER_DISCOUNT_PER_LEVEL = 0.05;
