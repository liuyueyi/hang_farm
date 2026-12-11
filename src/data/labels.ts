import { RAW_META } from './animals';
import { GOODS } from './buildings';
import type { ItemId } from '../core/types';

/** 任意物品（原料或成品）的图标 + 名称，避免各处重复做 RAW_META / GOODS 分支 */
export function itemLabel(id: ItemId): string {
  const raw = (RAW_META as Record<string, { icon: string; name: string }>)[id];
  if (raw) return `${raw.icon}${raw.name}`;
  const good = GOODS[id as keyof typeof GOODS];
  return good ? `${good.icon}${good.name}` : String(id);
}

export function itemName(id: ItemId): string {
  const raw = (RAW_META as Record<string, { name: string }>)[id];
  if (raw) return raw.name;
  const good = GOODS[id as keyof typeof GOODS];
  return good ? good.name : String(id);
}

export function itemIcon(id: ItemId): string {
  const raw = (RAW_META as Record<string, { icon: string }>)[id];
  if (raw) return raw.icon;
  const good = GOODS[id as keyof typeof GOODS];
  return good ? good.icon : '📦';
}
