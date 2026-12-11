import { bus, type ToastPayload } from '../core/bus';
import { div } from './dom';

/** 顶部飘字提示 */
export class Toaster {
  private root: HTMLDivElement;
  private items: HTMLElement[] = [];

  constructor(parent: HTMLElement) {
    this.root = div('toasts');
    parent.appendChild(this.root);
    bus.on('toast', (payload) => {
      const p = payload as ToastPayload;
      this.show(p.text, p.tone ?? 'plain', p.icon);
    });
  }

  show(text: string, tone: 'good' | 'bad' | 'plain' = 'plain', icon?: string): void {
    const node = div(`toast ${tone === 'plain' ? '' : tone}`.trim());
    if (icon) node.appendChild(div('t-icon', icon));
    node.appendChild(div('t-text', text));
    this.root.appendChild(node);
    this.items.push(node);
    if (this.items.length > 4) {
      const old = this.items.shift();
      old?.remove();
    }
    window.setTimeout(() => {
      node.classList.add('out');
      window.setTimeout(() => {
        node.remove();
        this.items = this.items.filter((n) => n !== node);
      }, 300);
    }, 2400);
  }
}
