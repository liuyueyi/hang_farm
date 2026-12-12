import { activeGoal, GUIDE_GOALS, type GoalAction } from '../data/guide';
import type { GameState } from '../core/types';
import { div, span } from './dom';

/** 左侧中部常驻的「下一步」卡片：把目标、进度与一键行动放在一起 */
export class GoalCard {
  private root: HTMLElement;
  private icon: HTMLElement;
  private title: HTMLElement;
  private step: HTMLElement;
  private detail: HTMLElement;
  private hint: HTMLElement;
  private bar: HTMLElement;
  private count: HTMLElement;
  private actionBtn: HTMLButtonElement;
  private folded = false;
  private sig = '';
  private pulseTimer = 0;

  constructor(parent: HTMLElement, private state: GameState, onAction: (action: GoalAction) => void) {
    this.root = div('goal-card');

    const head = div('goal-head');
    this.icon = span('goal-icon', '🎯');
    this.title = span('goal-title', '下一步');
    this.step = span('goal-step', '1/11');
    const fold = span('goal-fold', '▾');
    head.append(this.icon, this.title, this.step, fold);
    head.addEventListener('click', () => {
      this.folded = !this.folded;
      this.root.classList.toggle('folded', this.folded);
      fold.textContent = this.folded ? '▸' : '▾';
    });

    const body = div('goal-body');
    this.detail = div('goal-detail');
    this.hint = div('goal-hint');
    const track = div('goal-bar');
    this.bar = div('fill');
    track.appendChild(this.bar);
    const foot = div('goal-foot');
    this.count = span('goal-count', '0/3');
    this.actionBtn = document.createElement('button');
    this.actionBtn.type = 'button';
    this.actionBtn.className = 'goal-go';
    this.actionBtn.addEventListener('click', () => {
      const g = activeGoal(this.state);
      if (g) onAction(g.goal.action);
    });
    foot.append(this.count, this.actionBtn);
    body.append(this.detail, this.hint, track, foot);

    this.root.append(head, body);
    parent.appendChild(this.root);
    this.update(true);
  }

  update(force = false): void {
    const g = activeGoal(this.state);
    if (!g) return;

    const value = Math.min(g.value, g.target);
    const sig = `${g.goal.id}|${value}|${g.target}|${g.index}|${g.done}`;
    if (!force && sig === this.sig) return;
    const changed = sig !== this.sig;
    this.sig = sig;

    this.icon.textContent = g.done ? '🏆' : g.goal.icon;
    this.title.textContent = g.done ? '牧场大师' : '下一步目标';
    this.step.textContent = g.done ? '全达成' : `${g.index + 1}/${GUIDE_GOALS.length}`;
    this.detail.textContent = g.done ? '所有目标已完成，继续经营你的星辉牧场吧' : g.goal.title;
    this.hint.textContent = g.done ? '' : `${g.goal.detail} · ${g.goal.hint}`;
    this.count.textContent = g.done ? '✓' : `${value}/${g.target}`;
    this.actionBtn.textContent = g.done ? '看领地 →' : `${g.goal.actionLabel} →`;
    this.bar.style.width = `${Math.round((value / Math.max(1, g.target)) * 100)}%`;
    this.root.classList.toggle('done', g.done);

    if (changed && !g.done) {
      window.clearTimeout(this.pulseTimer);
      this.root.classList.remove('just-changed');
      // 触发一次重排让动画重新播放
      void this.root.offsetWidth;
      this.root.classList.add('just-changed');
      this.pulseTimer = window.setTimeout(() => this.root.classList.remove('just-changed'), 1200);
    }
  }
}
