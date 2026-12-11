import { normalizeState } from './state';
import type { GameState } from './types';

export const SAVE_KEY = 'starlit-ranch.save.v1';

export function loadState(): { state: GameState; fresh: boolean } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { state: normalizeState(null), fresh: true };
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), fresh: false };
  } catch (err) {
    console.warn('[save] 读取存档失败，使用新牧场', err);
    return { state: normalizeState(null), fresh: true };
  }
}

export function saveState(state: GameState): void {
  try {
    state.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('[save] 写入存档失败', err);
  }
}

export function exportSave(state: GameState): string {
  state.lastSeen = Date.now();
  return JSON.stringify(state, null, 2);
}

export function importSave(text: string): GameState {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('存档根节点必须是对象');
  }
  const state = normalizeState(parsed);
  state.lastSeen = Date.now();
  saveState(state);
  return state;
}

export function wipeSave(): void {
  localStorage.removeItem(SAVE_KEY);
}

export function hasSave(): boolean {
  return localStorage.getItem(SAVE_KEY) !== null;
}
