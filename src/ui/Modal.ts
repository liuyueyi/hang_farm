import { button, div } from './dom';

export interface ModalOptions {
  title: string;
  sub?: string;
  body: HTMLElement;
  footer?: HTMLElement;
  width?: number;
  /** 弹窗打开期间每 250ms 调用一次，用于刷新金币/按钮状态 */
  update?: () => void;
  onClose?: () => void;
}

/** 单例弹窗容器 */
export class ModalHost {
  private backdrop: HTMLDivElement;
  private box: HTMLDivElement;
  private head: HTMLDivElement;
  private bodyWrap: HTMLDivElement;
  private footWrap: HTMLDivElement;
  private timer: number | null = null;
  private opts: ModalOptions | null = null;

  constructor(parent: HTMLElement) {
    this.backdrop = div('modal-backdrop hidden');
    this.box = div('modal');
    this.head = div('modal-head');
    this.bodyWrap = div('modal-body');
    this.footWrap = div('modal-foot');
    this.box.append(this.head, this.bodyWrap, this.footWrap);
    this.backdrop.appendChild(this.box);
    parent.appendChild(this.backdrop);

    this.backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === this.backdrop) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('hidden');
  }

  open(opts: ModalOptions): void {
    this.close(false);
    this.opts = opts;

    this.head.innerHTML = '';
    const h = div('modal-title-wrap');
    const title = document.createElement('h3');
    title.textContent = opts.title;
    h.appendChild(title);
    if (opts.sub) h.appendChild(div('sub', opts.sub));
    const closeBtn = button('✕', 'modal-close', () => this.close());
    this.head.append(h, closeBtn);

    this.bodyWrap.innerHTML = '';
    this.bodyWrap.appendChild(opts.body);

    this.footWrap.innerHTML = '';
    if (opts.footer) this.footWrap.appendChild(opts.footer);
    this.footWrap.style.display = opts.footer ? 'flex' : 'none';

    if (opts.width) this.box.style.width = `min(${opts.width}px, 94vw)`;

    this.backdrop.classList.remove('hidden');
    opts.update?.();
    this.timer = window.setInterval(() => this.opts?.update?.(), 250);
  }

  refresh(): void {
    this.opts?.update?.();
  }

  close(notify = true): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.backdrop.classList.add('hidden');
    if (notify) this.opts?.onClose?.();
    this.opts = null;
  }
}
