import type { Big } from './bignum';

/* ============================================================
   全量 ID 定义 —— 内容表、存档、UI 共用同一套字符串字面量
   ============================================================ */

export type CropId = 'wheat' | 'corn' | 'pumpkin' | 'starwheat' | 'moonberry' | 'oat' | 'cane';

export type AnimalId = 'chicken' | 'sheep' | 'cow' | 'bee' | 'duck' | 'pig' | 'turkey';

/** 森林里的野生动物（猎人精灵的狩猎对象，也可点击互动） */
export type WildId = 'fox' | 'deer' | 'boar' | 'hare' | 'grouse';

/** 专职精灵：开荒 / 狩猎 / 捕鱼 / 采矿 */
export type SpecialistId = 'pioneer' | 'hunter' | 'fisher' | 'miner';

export type BuildingId =
  // 第一阶：基础作坊（初始地图即可建造）
  | 'bakery'
  | 'loom'
  | 'dairy'
  | 'apiary'
  | 'cannery'
  | 'starworks'
  // 第二阶：扩张地图解锁
  | 'mill'
  | 'creamery'
  | 'tailor'
  // 第三阶：庄园地图解锁
  | 'sugarhouse'
  | 'tavern'
  | 'observatory'
  // 第四阶：森林 / 原野解锁的野味与矿脉作坊
  | 'smokehouse'
  | 'fishery'
  | 'forge';

export type GoodId =
  | 'bread'
  | 'cloth'
  | 'cheese'
  | 'honeyjar'
  | 'jam'
  | 'starcake'
  | 'oatmeal'
  | 'sugar'
  | 'butter'
  | 'outfit'
  | 'ale'
  | 'starstone'
  | 'smokedmeat'
  | 'fishcan'
  | 'ingot';

export type RawId =
  | CropId
  | 'egg'
  | 'wool'
  | 'milk'
  | 'honey'
  | 'duckegg'
  | 'pork'
  | 'turkeyegg'
  // 专职精灵采集的野外素材
  | 'wood'
  | 'fish'
  | 'meat'
  | 'pelt'
  | 'ore';

/** 物品 = 原料 ∪ 成品。配方输入可以是任意物品（支持二级加工） */
export type ItemId = RawId | GoodId;

export type WeatherId = 'sunny' | 'rainy' | 'breezy' | 'starlight' | 'harvest';
export type PerkId = 'yield' | 'haste' | 'fertile' | 'trade' | 'craft' | 'offline' | 'capital';
export type PlotStage = 0 | 1 | 2 | 3;

/* ---------------- 实体 ---------------- */

export interface PlotState {
  id: number;
  crop: CropId | null;
  stage: PlotStage;
  progress: number;
}

export interface AnimalState {
  id: number;
  type: AnimalId;
  gx: number;
  gy: number;
  timer: number;
  dirX: number;
  dirY: number;
  moveTimer: number;
}

export interface BuildingState {
  id: BuildingId;
  level: number;
  /** 各原料的待加工缓冲（可以是原料，也可以是成品） */
  buffers: Partial<Record<ItemId, number>>;
  progress: number;
  /** 上次产出的时间戳（用于 UI 呼吸灯） */
  lastOutputAt: number;
}

export type WorkerPhase = 'idle' | 'wander' | 'toPlot' | 'workPlot' | 'toBuilding' | 'deliver';

export interface WorkerState {
  id: number;
  gx: number;
  gy: number;
  phase: WorkerPhase;
  targetId: number;
  timer: number;
  carry: { id: ItemId; qty: number } | null;
}

export interface OrderState {
  uid: string;
  tplId: string;
  need: { id: ItemId; qty: number };
  gold: Big;
  stars: number;
}

/** 专职精灵：等级 0 表示尚未雇佣 */
export interface SpecialistState {
  level: number;
  /** 当前采集周期进度 0~1 */
  progress: number;
  /** 累计采集次数（用于猎人「每 3 次掉兽皮」这类规则） */
  cycles: number;
}

export interface Stats {
  harvested: number;
  collected: number;
  crafted: number;
  orders: number;
  prestiges: number;
  earned: Big;
  clicks: number;
}

export interface Settings {
  sfx: boolean;
  showGrid: boolean;
  quality: 'high' | 'low';
  /** 自动出售没有对应工坊消耗的多余原料 */
  autoSellRaw: boolean;
  /** 极简 HUD：隐藏天气/仓库/订单等浮层，只留核心数值 */
  hudLite: boolean;
}

/* ---------------- 根状态 ---------------- */

export interface GameState {
  version: number;
  createdAt: number;
  lastSeen: number;
  playTime: number;

  gold: Big;
  stars: number;
  prestige: number;
  starsClaimed: number;

  weather: { id: WeatherId; remaining: number };
  selectedCrop: CropId;
  toolLevel: number;

  /** 地图等级：0 小牧场 / 1 溪畔牧场 / 2 星辉庄园 */
  mapTier: number;
  /** 每种畜栏的扩建等级（0 起），每级 +4 容量 */
  penLevel: Record<AnimalId, number>;

  plots: PlotState[];
  animals: AnimalState[];
  buildings: BuildingState[];
  workers: WorkerState[];
  /** 四类专职精灵的等级与采集进度 */
  specialists: Record<SpecialistId, SpecialistState>;

  inventory: Record<RawId, number>;
  goods: Record<GoodId, number>;
  autoSell: Record<GoodId, boolean>;

  orders: OrderState[];
  perks: Record<PerkId, number>;

  stats: Stats;
  settings: Settings;

  /** 离线结算缓存：上次离线收益，供 HUD 展示 */
  lastOffline: { seconds: number; gold: number; at: number } | null;
}

export interface SimEvent {
  type:
    | 'harvest'
    | 'plant'
    | 'animal'
    | 'collect'
    | 'craft'
    | 'deliver'
    | 'weather'
    | 'sell'
    | 'prestige'
    | 'levelup'
    | 'gather'
    | 'expand';
  gx: number;
  gy: number;
  text: string;
  tone?: 'good' | 'gold' | 'star' | 'plain';
}
