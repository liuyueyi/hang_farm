import { big, fmt, fmtInt, gte } from '../core/bignum';
import { earnedAtLeast, pendingStars, plotCost, toolCost, workerCost } from '../core/formulas';
import { expandPlot, hireWorker, setCrop, upgradeTool, mapUpgrade } from '../core/actions';
import { specialistRate } from '../core/gathering';
import { bus, toast } from '../core/bus';
import { CROP_LIST, CROPS } from '../data/crops';
import { RAW_META } from '../data/animals';
import { BUILDINGS, GOODS } from '../data/buildings';
import { SPECIALIST_LIST } from '../data/specialists';
import { WEATHERS } from '../data/weather';
import { layoutOf, MAX_TIER } from '../data/layout';
import { button, clear, div, span } from './dom';
import type { CropId, GameState, GoodId, RawId, SpecialistId } from '../core/types';
import type { Simulation } from '../core/simulation';
import type { ModalHost } from './Modal';
import { openAnimalPanel } from './panels/AnimalPanel';
import { openBuildingPanel } from './panels/BuildingPanel';
import { openMarketPanel } from './panels/MarketPanel';
import { openPrestigePanel } from './panels/PrestigePanel';
import { openSavePanel } from './panels/SavePanel';
import { openHelpPanel } from './panels/HelpPanel';
import { openTerritoryPanel } from './panels/TerritoryPanel';
import { openSpecialistPanel } from './panels/SpecialistPanel';
import { GoalCard } from './GoalCard';
import type { GoalAction } from '../data/guide';

/**
 * 顶栏 / 仓库 / 精灵条 / 操作栏
 *
 * 布局原则：每一块都只有一行高。
 * 内容变多时横向滚动，而不是换行堆叠，避免后期把画面糊满。
 */
export class Hud {
  private goldValue!: HTMLElement;
  private cpsValue!: HTMLElement;
  private starValue!: HTMLElement;
  private weatherName!: HTMLElement;
  private weatherTimer!: HTMLElement;
  private weatherStat!: HTMLElement;
  private invRoot!: HTMLElement;
  private invBody!: HTMLElement;
  private invCount!: HTMLElement;
  private cropRoot!: HTMLElement;
  private specRoot!: HTMLElement;
  private leftDock!: HTMLElement;
  private landBtn!: HTMLButtonElement;
  private plotBtn!: HTMLButtonElement;
  private workerBtn!: HTMLButtonElement;
  private toolBtn!: HTMLButtonElement;
  private landLabel!: HTMLElement;
  private plotLabel!: HTMLElement;
  private workerLabel!: HTMLElement;
  private toolLabel!: HTMLElement;
  private prestigeLabel!: HTMLElement;
  private prestigeDot!: HTMLElement;
  private goal!: GoalCard;

  private invChips = new Map<string, { node: HTMLElement; count: HTMLElement }>();
  private cropBtns = new Map<CropId, HTMLButtonElement>();
  private specChips = new Map<SpecialistId, { node: HTMLElement; lv: HTMLElement; bar: HTMLElement }>();
  private invSignature = '';
  private cropSignature = '';

  /** 已提示过「可以扩张」的地图等级，避免反复弹提示 */
  private expandHinted = -1;

  constructor(
    private root: HTMLElement,
    private state: GameState,
    private sim: Simulation,
    private host: ModalHost
  ) {
    this.leftDock = div('left-dock');
    this.root.appendChild(this.leftDock);

    this.buildTopbar();
    this.buildSpecStrip();
    this.buildInventory();
    this.goal = new GoalCard(this.root, this.state, (a) => this.goalAction(a));
    this.buildActionbar();
    this.buildFabs();
    this.applyHudMode();
    this.update(true);

    // 场景里点击开荒营地 / 专职精灵 → 打开对应面板
    bus.on('ui:open-territory', () => this.openTerritory());
    bus.on('ui:open-specialists', (p) => this.openSpecialists(p as SpecialistId | undefined));
  }

  /* ---------------- 结构 ---------------- */

  private buildTopbar(): void {
    const top = div('topbar');
    const row = div('stat-row');

    const makeStat = (cls: string, icon: string, label: string) => {
      const wrap = div(`stat ${cls}`);
      wrap.appendChild(div('ico', icon));
      const body = div('body');
      const lab = div('label', label);
      body.appendChild(lab);
      const value = div('value', '0');
      body.appendChild(value);
      wrap.appendChild(body);
      row.appendChild(wrap);
      return { wrap, value, label: lab };
    };

    this.goldValue = makeStat('stat--gold', '💰', '金币').value;
    this.cpsValue = makeStat('', '⚡', '产能').value;
    this.starValue = makeStat('stat--star', '⭐', '星光').value;

    const weather = makeStat('stat--weather', '☀️', '晴朗');
    this.weatherStat = weather.wrap;
    this.weatherName = weather.label;
    this.weatherTimer = weather.value;

    this.cropRoot = div('crop-picker');

    top.append(row, this.cropRoot);
    this.root.appendChild(top);
  }

  /** 左下角：专职精灵状态条 */
  private buildSpecStrip(): void {
    this.specRoot = div('spec-strip');
    this.specRoot.title = '专职精灵：开荒 / 捕鱼 / 采矿 / 狩猎（点击查看）';

    for (const def of SPECIALIST_LIST) {
      const chip = div('spec-chip');
      chip.appendChild(span('em', def.icon));
      const lv = span('lv', '—');
      const bar = div('bar');
      const fill = div('fill');
      bar.appendChild(fill);
      chip.append(lv, bar);
      chip.addEventListener('click', () => this.openSpecialists(def.id));
      this.specRoot.appendChild(chip);
      this.specChips.set(def.id, { node: chip, lv, bar: fill });
    }
    this.leftDock.appendChild(this.specRoot);
  }

  private buildInventory(): void {
    const wrap = div('inventory-bar');
    const head = div('inv-head');
    head.innerHTML = '<span class="ih-t">📦 仓库</span><span class="ih-n">0 种</span><span class="ih-c">▾</span>';
    this.invCount = head.querySelector('.ih-n') as HTMLElement;
    head.addEventListener('click', () => {
      wrap.classList.toggle('folded');
      head.querySelector('.ih-c')!.textContent = wrap.classList.contains('folded') ? '▸' : '▾';
    });

    this.invBody = div('inv-body');
    this.invRoot = this.invBody;
    wrap.append(head, this.invBody);
    this.leftDock.appendChild(wrap);
  }

  private actBtn(icon: string, label: string, cls: string, onClick: () => void): { btn: HTMLButtonElement; label: HTMLElement } {
    const b = button('', `btn ${cls}`, onClick);
    b.appendChild(span('bi', icon));
    const t = span('bl', label);
    b.appendChild(t);
    return { btn: b, label: t };
  }

  private buildActionbar(): void {
    const bar = div('actionbar');

    const plot = this.actBtn('🌱', '扩建农田', '', () => this.run(expandPlot(this.state)));
    this.plotLabel = plot.label;
    this.plotBtn = plot.btn;
    const land = this.actBtn('🏞️', '领地', 'btn--blue', () => this.openTerritory());
    this.landBtn = land.btn;
    this.landLabel = land.label;

    const build = this.actBtn('🏗️', '工坊', 'btn--green', () => openBuildingPanel(this.host, this.state, this.sim));
    const animal = this.actBtn('🐄', '动物', 'btn--green', () => openAnimalPanel(this.host, this.state, this.sim));
    const spec = this.actBtn('🧚', '精灵', 'btn--green', () => this.openSpecialists());
    const market = this.actBtn('🪙', '市场', 'btn--blue', () => openMarketPanel(this.host, this.state, this.sim));

    const worker = this.actBtn('✨', '雇佣', '', () => this.run(hireWorker(this.state)));
    this.workerLabel = worker.label;
    this.workerBtn = worker.btn;
    const tool = this.actBtn('🔧', '工具', '', () => this.run(upgradeTool(this.state)));
    this.toolLabel = tool.label;
    this.toolBtn = tool.btn;

    const prestige = this.actBtn('🎪', '庆典', 'btn--purple', () => openPrestigePanel(this.host, this.state, this.sim));
    this.prestigeLabel = prestige.label;
    this.prestigeDot = div('dot');
    prestige.btn.appendChild(this.prestigeDot);

    const g1 = div('ab-group');
    g1.append(plot.btn, land.btn);
    const g2 = div('ab-group');
    g2.append(build.btn, animal.btn, spec.btn, market.btn);
    const g3 = div('ab-group');
    g3.append(worker.btn, tool.btn, prestige.btn);

    bar.append(g1, g2, g3);
    this.root.appendChild(bar);
  }

  private buildFabs(): void {
    const col = div('fab-col');
    const save = button('💾', 'fab', () => openSavePanel(this.host, this.state, this.sim));
    save.title = '存档 / 导入导出';
    const help = button('❓', 'fab', () => openHelpPanel(this.host, this.state));
    help.title = '玩法说明';
    const center = button('🎯', 'fab', () => bus.emit('world:center'));
    center.title = '回到牧场中心';
    const eye = button('👁', 'fab', () => {
      this.state.settings.hudLite = !this.state.settings.hudLite;
      this.applyHudMode();
      toast(this.state.settings.hudLite ? '已切换到极简界面' : '已恢复完整界面', 'plain');
    });
    eye.title = '极简界面（只看风景）';
    col.append(save, help, center, eye);
    this.root.appendChild(col);
  }

  private applyHudMode(): void {
    this.root.classList.toggle('hud-lite', this.state.settings.hudLite);
  }

  /* ---------------- 更新 ---------------- */

  private run(res: { ok: boolean; msg?: string; tone?: 'good' | 'bad' }): void {
    if (res.msg) toast(res.msg, res.ok ? 'good' : 'bad');
    this.update(true);
  }

  private openSpecialists(focus?: SpecialistId): void {
    openSpecialistPanel(this.host, this.state, this.sim, focus);
  }

  private openTerritory(): void {
    openTerritoryPanel(this.host, this.state, this.sim, () => this.update(true));
  }

  /** 目标卡的一键行动：直接执行或打开对应面板 */
  private goalAction(action: GoalAction): void {
    switch (action) {
      case 'harvest':
        bus.emit('world:focus-ripe');
        break;
      case 'orders':
        bus.emit('ui:flash-orders');
        break;
      case 'plot':
        this.run(expandPlot(this.state));
        break;
      case 'worker':
        this.run(hireWorker(this.state));
        break;
      case 'specialist':
        this.openSpecialists('pioneer');
        break;
      case 'building':
        openBuildingPanel(this.host, this.state, this.sim);
        break;
      case 'animal':
        openAnimalPanel(this.host, this.state, this.sim);
        break;
      case 'territory':
        this.openTerritory();
        break;
      case 'prestige':
        openPrestigePanel(this.host, this.state, this.sim);
        break;
      case 'market':
        openMarketPanel(this.host, this.state, this.sim);
        break;
    }
  }

  update(force = false): void {
    const s = this.state;
    this.goldValue.textContent = fmt(s.gold);
    this.cpsValue.innerHTML = `${fmt(big(this.sim.cps))}<small>/s</small>`;
    this.starValue.textContent = fmtInt(s.stars);

    const w = WEATHERS[s.weather.id];
    this.weatherName.textContent = w.name;
    this.weatherTimer.textContent = `${Math.max(0, Math.ceil(s.weather.remaining))}s`;
    const ico = this.weatherStat.querySelector('.ico');
    if (ico) ico.textContent = w.icon;
    this.weatherStat.title = `${w.name}：${this.describeWeather(w.id)}`;

    this.refreshInventory(force);
    this.refreshCrops(force);
    this.refreshSpecialists();
    this.goal.update(force);

    // 农田
    const layout = layoutOf(s);
    const pc = plotCost(s);
    const maxPlots = layout.plots.length;
    const plotFull = s.plots.length >= maxPlots;
    this.plotLabel.textContent = plotFull ? '农田已满' : `农田 ${s.plots.length}/${maxPlots}`;
    this.plotBtn.title = plotFull ? '这块地已开垦完，扩张领地可以再来更多农田' : `扩建下一块农田需要 ${pc} 金`;
    this.plotBtn.disabled = plotFull || !gte(s.gold, big(pc));

    // 领地
    const up = mapUpgrade(s);
    this.landLabel.textContent = up.next ? `领地 ${layout.tier + 1}/${MAX_TIER + 1}` : '领地 满级';
    this.landBtn.title = up.next
      ? `当前：${layout.name}\n下一站：${up.next.name}（${up.next.gridW}×${up.next.gridH}）\n需累计 ${fmtInt(up.next.unlockEarned)} 金 · 花费 ${fmtInt(up.price)} 金`
      : `当前：${layout.name}（已全境开垦）`;
    this.landBtn.classList.toggle('btn--gold', up.ready);
    this.landBtn.classList.toggle('ready', up.ready);
    if (up.ready && this.expandHinted !== layout.tier) {
      this.expandHinted = layout.tier;
      toast(`领地可以扩张了！点击地图东南角的开荒营地`, 'good', '🚩');
    }

    // 精灵 / 工具
    const wc = workerCost(s);
    const wFull = s.workers.length >= 8;
    this.workerLabel.textContent = wFull ? '精灵已满' : `雇佣 ${s.workers.length}/8`;
    this.workerBtn.title = wFull ? '牧场精灵已满' : `雇佣一只牧场精灵需要 ${wc} 金`;
    this.workerBtn.disabled = wFull || !gte(s.gold, big(wc));

    const tc = toolCost(s);
    this.toolLabel.textContent = `工具 Lv.${s.toolLevel}`;
    this.toolBtn.title = `升级工具需要 ${tc} 金`;
    this.toolBtn.disabled = !gte(s.gold, big(tc));

    const pending = pendingStars(s);
    this.prestigeLabel.textContent = pending > 0 ? `庆典 +${pending}⭐` : '庆典';
    this.prestigeDot.style.display = pending > 0 ? 'block' : 'none';
  }

  private describeWeather(id: string): string {
    const w = WEATHERS[id as keyof typeof WEATHERS];
    const parts: string[] = [];
    if (w.grow !== 1) parts.push(`生长${w.grow > 1 ? '+' : ''}${Math.round((w.grow - 1) * 100)}%`);
    if (w.craft !== 1) parts.push(`加工${w.craft > 1 ? '+' : ''}${Math.round((w.craft - 1) * 100)}%`);
    if (w.sell !== 1) parts.push(`售价${w.sell > 1 ? '+' : ''}${Math.round((w.sell - 1) * 100)}%`);
    if (w.worker !== 1) parts.push(`工人${w.worker > 1 ? '+' : ''}${Math.round((w.worker - 1) * 100)}%`);
    return parts.length ? parts.join(' · ') : '一切正常';
  }

  /* ---------------- 仓库 ---------------- */

  private refreshInventory(force: boolean): void {
    const s = this.state;
    const unlockedRaw = (Object.keys(RAW_META) as RawId[]).filter((id) => {
      if (id in CROPS) return earnedAtLeast(s, CROPS[id as CropId].unlockEarned);
      return true;
    });
    const unlockedGoods = (Object.keys(GOODS) as GoodId[]).filter(
      (id) => s.goods[id] > 0 || s.buildings.some((b) => BUILDINGS[b.id].output === id)
    );

    const sig = [...unlockedRaw, '|', ...unlockedGoods].join(',');
    if (force || sig !== this.invSignature) {
      this.invSignature = sig;
      clear(this.invRoot);
      this.invChips.clear();
      for (const id of unlockedRaw) {
        const meta = RAW_META[id];
        const chip = div('inv-chip');
        chip.title = meta.name;
        chip.appendChild(span('em', meta.icon));
        chip.appendChild(span('nm', meta.name));
        const count = span('n', '0');
        chip.appendChild(count);
        chip.addEventListener('click', () => openMarketPanel(this.host, this.state, this.sim));
        this.invRoot.appendChild(chip);
        this.invChips.set(id, { node: chip, count });
      }
      for (const id of unlockedGoods) {
        const meta = GOODS[id];
        const chip = div('inv-chip good');
        chip.title = meta.name;
        chip.appendChild(span('em', meta.icon));
        chip.appendChild(span('nm', meta.name));
        const count = span('n', '0');
        chip.appendChild(count);
        chip.addEventListener('click', () => openMarketPanel(this.host, this.state, this.sim));
        this.invRoot.appendChild(chip);
        this.invChips.set(id, { node: chip, count });
      }
      this.invCount.textContent = `${unlockedRaw.length + unlockedGoods.length} 种`;
    }

    for (const [id, ref] of this.invChips) {
      const value = id in CROPS || id in RAW_META ? s.inventory[id as RawId] : s.goods[id as GoodId];
      const n = value ?? 0;
      ref.count.textContent = fmtInt(n);
      // 数量为 0 的物资淡出，避免一排空壳占位置
      ref.node.classList.toggle('empty', n <= 0);
    }
  }

  /* ---------------- 作物 ---------------- */

  private refreshCrops(force: boolean): void {
    const s = this.state;
    const sig = CROP_LIST.filter((c) => earnedAtLeast(s, c.unlockEarned))
      .map((c) => c.id)
      .join(',');
    if (force || sig !== this.cropSignature) {
      this.cropSignature = sig;
      clear(this.cropRoot);
      this.cropBtns.clear();
      for (const crop of CROP_LIST) {
        const unlocked = earnedAtLeast(s, crop.unlockEarned);
        const b = button(crop.icon, `crop-btn${unlocked ? '' : ' locked'}`, () => {
          if (!unlocked) {
            toast(`${crop.name} 需要累计赚取 ${crop.unlockEarned} 金币解锁`, 'bad');
            return;
          }
          const res = setCrop(this.state, crop.id);
          if (res.ok) toast(res.msg!, 'good');
          this.update(true);
        });
        b.title = unlocked
          ? `${crop.name} · ${crop.grow}s 成熟 · 产量 ${crop.yield}`
          : `${crop.name}（未解锁：累计 ${crop.unlockEarned} 金币）`;
        if (s.selectedCrop === crop.id) b.classList.add('active');
        this.cropRoot.appendChild(b);
        this.cropBtns.set(crop.id, b);
      }
    }
    for (const [id, b] of this.cropBtns) {
      b.classList.toggle('active', s.selectedCrop === id);
    }
  }

  /* ---------------- 专职精灵 ---------------- */

  private refreshSpecialists(): void {
    for (const def of SPECIALIST_LIST) {
      const chip = this.specChips.get(def.id);
      if (!chip) continue;
      const rec = this.state.specialists[def.id];
      const lv = rec?.level ?? 0;
      chip.node.classList.toggle('on', lv > 0);
      chip.lv.textContent = lv > 0 ? `Lv${lv}` : '—';
      chip.bar.style.width = `${Math.round(Math.min(1, rec?.progress ?? 0) * 100)}%`;
      chip.node.title =
        lv > 0
          ? `${def.name} Lv.${lv} · 约 ${specialistRate(this.state, def.id).toFixed(1)}/s`
          : `${def.name}（未雇佣）`;
    }
  }

  /** 供外部在设置变化时强制刷新 */
  refresh(): void {
    this.applyHudMode();
    this.update(true);
  }
}
