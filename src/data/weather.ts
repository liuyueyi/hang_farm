import type { WeatherId } from '../core/types';

export interface WeatherDef {
  id: WeatherId;
  name: string;
  icon: string;
  grow: number;
  craft: number;
  sell: number;
  worker: number;
  duration: number;
  weight: number;
  tint: number;
  tintAlpha: number;
  desc: string;
}

export const WEATHERS: Record<WeatherId, WeatherDef> = {
  sunny: {
    id: 'sunny',
    name: '晴朗',
    icon: '☀️',
    grow: 1.0,
    craft: 1.0,
    sell: 1.0,
    worker: 1.0,
    duration: 55,
    weight: 40,
    tint: 0xffffff,
    tintAlpha: 0,
    desc: '万里无云，牧场一切照常。'
  },
  rainy: {
    id: 'rainy',
    name: '细雨',
    icon: '🌧️',
    grow: 1.4,
    craft: 1.0,
    sell: 1.0,
    worker: 0.92,
    duration: 42,
    weight: 24,
    tint: 0x8fb8e8,
    tintAlpha: 0.16,
    desc: '雨水滋润，作物生长 +40%，工人稍慢。'
  },
  breezy: {
    id: 'breezy',
    name: '微风',
    icon: '🍃',
    grow: 1.12,
    craft: 1.12,
    sell: 1.0,
    worker: 1.35,
    duration: 38,
    weight: 20,
    tint: 0xd8f0c8,
    tintAlpha: 0.08,
    desc: '清爽的风，工人速度 +35%。'
  },
  starlight: {
    id: 'starlight',
    name: '星夜',
    icon: '✨',
    grow: 1.08,
    craft: 1.45,
    sell: 1.25,
    worker: 1.05,
    duration: 46,
    weight: 12,
    tint: 0xb9a6ff,
    tintAlpha: 0.2,
    desc: '星辉洒落，加工 +45%，售价 +25%。'
  },
  harvest: {
    id: 'harvest',
    name: '丰收季',
    icon: '🌾',
    grow: 1.28,
    craft: 1.28,
    sell: 1.4,
    worker: 1.12,
    duration: 32,
    weight: 8,
    tint: 0xffd08a,
    tintAlpha: 0.14,
    desc: '金色的季节！全产出 +28%，售价 +40%。'
  }
};

export const WEATHER_LIST = Object.values(WEATHERS);

export function pickNextWeather(current: WeatherId, roll: number): WeatherId {
  const pool = WEATHER_LIST.filter((w) => w.id !== current);
  const total = pool.reduce((s, w) => s + w.weight, 0);
  let acc = roll * total;
  for (const w of pool) {
    acc -= w.weight;
    if (acc <= 0) return w.id;
  }
  return pool[pool.length - 1].id;
}
