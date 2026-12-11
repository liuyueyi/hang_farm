type Handler = (payload: unknown) => void;

/** 极简事件总线：世界层 → UI 层解耦 */
class Bus {
  private map = new Map<string, Set<Handler>>();

  on(event: string, fn: Handler): () => void {
    if (!this.map.has(event)) this.map.set(event, new Set());
    this.map.get(event)!.add(fn);
    return () => this.off(event, fn);
  }

  off(event: string, fn: Handler): void {
    this.map.get(event)?.delete(fn);
  }

  emit(event: string, payload?: unknown): void {
    const set = this.map.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (err) {
        console.warn(`[bus] ${event} 处理失败`, err);
      }
    }
  }
}

export const bus = new Bus();

export interface ToastPayload {
  text: string;
  tone?: 'good' | 'bad' | 'plain';
  icon?: string;
}

export function toast(text: string, tone: 'good' | 'bad' | 'plain' = 'plain', icon?: string): void {
  bus.emit('toast', { text, tone, icon } satisfies ToastPayload);
}
