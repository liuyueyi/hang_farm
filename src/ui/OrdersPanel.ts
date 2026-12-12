import { fmt, fmtInt } from '../core/bignum';
import { claimOrder } from '../core/actions';
import { haveOf } from '../core/formulas';
import { RAW_META } from '../data/animals';
import { GOODS } from '../data/buildings';
import { ORDER_BY_ID } from '../data/orders';
import { bus, toast } from '../core/bus';
import { button, clear, div } from './dom';
import type { GameState, ItemId } from '../core/types';
import type { Simulation } from '../core/simulation';

interface Row {
  uid: string;
  need: HTMLElement;
  btn: HTMLButtonElement;
  reward: HTMLElement;
}

/** 右上角订单板（可折叠，标题上带「可交付」数量） */
export class OrdersPanel {
  private panel: HTMLElement;
  private listEl: HTMLDivElement;
  private badge: HTMLElement;
  private caret: HTMLElement;
  private rows = new Map<string, Row>();
  private signature = '';

  constructor(
    private root: HTMLElement,
    private state: GameState,
    private sim: Simulation
  ) {
    const panel = div('panel orders-panel');
    const head = div('panel-title orders-head');
    const title = document.createElement('span');
    title.textContent = '📜 牧场订单';
    this.badge = document.createElement('span');
    this.badge.className = 'o-badge';
    this.badge.textContent = '0';
    this.caret = document.createElement('span');
    this.caret.className = 'o-caret';
    this.caret.textContent = '▾';
    head.append(title, this.badge, this.caret);
    head.title = '点击折叠 / 展开订单板';
    head.addEventListener('click', () => this.toggle());

    this.listEl = div('orders-list');
    panel.append(head, this.listEl);
    this.root.appendChild(panel);
    this.panel = panel;

    if (localStorage.getItem('starlit.hud.orders') === 'folded') panel.classList.add('folded');
    this.caret.textContent = panel.classList.contains('folded') ? '▸' : '▾';

    bus.on('ui:flash-orders', () => {
      if (this.panel.classList.contains('folded')) this.toggle();
      this.panel.classList.remove('flash');
      void this.panel.offsetWidth;
      this.panel.classList.add('flash');
      window.setTimeout(() => this.panel.classList.remove('flash'), 1500);
    });

    this.rebuild();
  }

  private toggle(): void {
    const folded = this.panel.classList.toggle('folded');
    this.caret.textContent = folded ? '▸' : '▾';
    localStorage.setItem('starlit.hud.orders', folded ? 'folded' : 'open');
  }

  private itemLabel(id: ItemId): string {
    if (id in RAW_META) return `${RAW_META[id as keyof typeof RAW_META].icon}${RAW_META[id as keyof typeof RAW_META].name}`;
    const g = GOODS[id as keyof typeof GOODS];
    return `${g.icon}${g.name}`;
  }

  private rebuild(): void {
    this.signature = this.state.orders.map((o) => `${o.uid}:${o.need.qty}`).join('|');
    clear(this.listEl);
    this.rows.clear();

    for (const order of this.state.orders) {
      const card = div('order-card');
      const main = div('order-main');
      const name = div('order-name', this.orderTitle(order.tplId));
      const need = div('order-need');
      const reward = div('order-reward', `+${fmt(order.gold)} 金${order.stars ? ` +${order.stars}⭐` : ''}`);
      main.append(name, need, reward);

      const btn = button('交付', 'btn btn--sm btn--green', () => {
        const res = claimOrder(this.state, order.uid);
        if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad', res.ok ? '📦' : undefined);
        if (res.ok) bus.emit('order:claimed');
        this.rebuild();
      });

      card.append(main, btn);
      this.listEl.appendChild(card);
      this.rows.set(order.uid, { uid: order.uid, need, btn, reward });
    }
    this.update();
  }

  private orderTitle(tplId: string): string {
    return ORDER_BY_ID.get(tplId)?.name ?? '牧场订单';
  }

  update(): void {
    const sig = this.state.orders.map((o) => `${o.uid}:${o.need.qty}`).join('|');
    if (sig !== this.signature) {
      this.rebuild();
      return;
    }
    let readyCount = 0;
    for (const order of this.state.orders) {
      const row = this.rows.get(order.uid);
      if (!row) continue;
      const have = haveOf(this.state, order.need.id);
      const ok = have >= order.need.qty;
      if (ok) readyCount += 1;
      row.need.innerHTML = `${this.itemLabel(order.need.id)} <b class="${ok ? 'ok' : ''}">${fmtInt(
        Math.min(have, order.need.qty)
      )}/${order.need.qty}</b>`;
      row.btn.disabled = !ok;
      row.btn.textContent = ok ? '交付' : '缺货';
      row.btn.parentElement?.classList.toggle('ready', ok);
    }
    this.badge.textContent = String(readyCount);
    this.badge.classList.toggle('hot', readyCount > 0);
  }

  refresh(): void {
    this.rebuild();
  }
}
