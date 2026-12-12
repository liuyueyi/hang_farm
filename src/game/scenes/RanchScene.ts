import Phaser from 'phaser';
import { buildTextures } from '../art/textures';
import { preloadCC0 } from '../art/external';
import { FONT_STACK } from '../art/palette';
import { GroundLayer } from '../world/GroundLayer';
import { DecorLayer } from '../world/DecorLayer';
import { PlotLayer } from '../world/PlotLayer';
import { AnimalLayer } from '../world/AnimalLayer';
import { BuildingLayer } from '../world/BuildingLayer';
import { WorkerLayer } from '../world/WorkerLayer';
import { WildlifeLayer } from '../world/WildlifeLayer';
import { SpecialistLayer } from '../world/SpecialistLayer';
import { FrontierLayer } from '../world/FrontierLayer';
import { WeatherFx } from '../world/WeatherFx';
import { DayNight } from '../world/DayNight';
import { CameraRig } from '../world/CameraRig';
import { isoX, isoY, setGridSize, tileCenter } from '../world/IsoGrid';
import { harvestPlot, plantPlot } from '../../core/actions';
import { bus, toast } from '../../core/bus';
import { CROPS } from '../../data/crops';
import { BUILDINGS } from '../../data/buildings';
import { getLayout, type MapLayout } from '../../data/layout';
import { SPECIALISTS } from '../../data/specialists';
import type { Simulation } from '../../core/simulation';
import type { BuildingId, GameState, SimEvent, SpecialistId } from '../../core/types';

const TONE_COLOR: Record<string, string> = {
  good: '#b6f08a',
  gold: '#ffd166',
  star: '#c9b4f5',
  plain: '#fff4d6'
};

export class RanchScene extends Phaser.Scene {
  private ground!: GroundLayer;
  private decor!: DecorLayer;
  private plots!: PlotLayer;
  private animals!: AnimalLayer;
  private buildings!: BuildingLayer;
  private workers!: WorkerLayer;
  private wildlife?: WildlifeLayer;
  private specialists!: SpecialistLayer;
  private frontier?: FrontierLayer;
  private weather!: WeatherFx;
  private dayNight!: DayNight;
  private rig!: CameraRig;

  private layout!: MapLayout;
  private floatCount = 0;
  private petCooldown = new Map<number, number>();

  constructor(
    private state: GameState,
    private sim: Simulation
  ) {
    super({ key: 'Ranch' });
  }

  preload(): void {
    preloadCC0(this);
  }

  create(): void {
    buildTextures(this);

    this.layout = getLayout(this.state.mapTier);
    setGridSize(this.layout.gridW, this.layout.gridH);

    this.ground = new GroundLayer(this, this.layout);
    this.decor = new DecorLayer(this, this.layout, this.ground.terrain, this.state);
    this.frontier = new FrontierLayer(this, this.layout, this.state);
    this.buildEntities();
    this.weather = new WeatherFx(this);
    this.weather.setWeather(this.state.weather.id);
    this.dayNight = new DayNight(this);
    this.rig = new CameraRig(this);

    this.setupInput();

    bus.on('world:rebuild', () => this.rebuildWorld());
    bus.on('world:center', () => this.rig.center());
    bus.on('world:zoom', (k) => this.rig.zoomBy(k as number));
    bus.on('world:focus-ripe', () => this.focusRipePlot());

    this.game.events.emit('ranch-ready');
  }

  private buildEntities(): void {
    this.plots = new PlotLayer(this, this.state, this.layout);
    this.animals = new AnimalLayer(this, this.state);
    this.buildings = new BuildingLayer(this, this.state, this.layout);
    this.workers = new WorkerLayer(this, this.state);
    this.specialists = new SpecialistLayer(this, this.state, this.layout);
    // 森林野生动物：随地面/布景一起重建
    this.wildlife = new WildlifeLayer(
      this,
      this.ground.terrain.regions,
      this.layout.gridW,
      this.layout.gridH
    );
  }

  private destroyEntities(): void {
    this.plots?.destroy();
    this.animals?.destroy();
    this.buildings?.destroy();
    this.workers?.destroy();
    this.specialists?.destroy();
    this.wildlife?.destroy();
    this.wildlife = undefined;
  }

  /** 只重建动态实体（建筑/农田/牲畜/工人变化时） */
  private rebuildEntities(): void {
    this.destroyEntities();
    this.buildEntities();
  }

  /** 地图等级变化：连地面、布景、相机一起重建 */
  private rebuildWorld(): void {
    const next = getLayout(this.state.mapTier);
    if (next.tier === this.layout.tier) {
      this.rebuildEntities();
      return;
    }
    this.destroyEntities();
    this.ground?.destroy();
    this.decor?.destroy();
    this.frontier?.destroy();

    this.layout = next;
    setGridSize(next.gridW, next.gridH);
    this.ground = new GroundLayer(this, next);
    this.decor = new DecorLayer(this, next, this.ground.terrain, this.state);
    this.frontier = new FrontierLayer(this, next, this.state);
    this.buildEntities();
    this.rig.refresh();
    this.cameras.main.fadeIn(420, 20, 14, 8);
  }

  private setupInput(): void {
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.rig.wasDragged) return;
      const hits = this.input.hitTestPointer(pointer) as Phaser.GameObjects.Image[];
      if (!hits || hits.length === 0) return;
      const sorted = [...hits].sort((a, b) => (b.depth ?? 0) - (a.depth ?? 0));
      for (const obj of sorted) {
        const hit = obj.getData?.('hit') as { kind: string; id: string | number } | undefined;
        if (!hit) continue;
        if (hit.kind === 'plot') this.onPlotClick(hit.id as number);
        else if (hit.kind === 'animal') this.onAnimalClick(hit.id as number);
        else if (hit.kind === 'building') this.onBuildingClick(hit.id as BuildingId);
        else if (hit.kind === 'wild') this.onWildClick(hit.id as number);
        else if (hit.kind === 'specialist') this.onSpecialistClick(hit.id as string);
        else if (hit.kind === 'frontier') bus.emit('ui:open-territory');
        return;
      }
    });
  }

  private onPlotClick(id: number): void {
    const p = this.state.plots[id];
    if (!p) return;
    this.plots.bounce(id);

    if (p.stage === 3) {
      const res = harvestPlot(this.state, id);
      if (res.ok) toast(res.msg ?? '收获', 'good', '🌾');
      return;
    }
    if (!p.crop) {
      const res = plantPlot(this.state, id, this.state.selectedCrop);
      if (!res.ok) {
        toast(res.msg ?? '无法播种', 'bad');
        return;
      }
      const slot = this.layout.plots[id];
      this.floatText(slot.gx + 0.5, slot.gy + 0.5, `🌱${CROPS[this.state.selectedCrop].name}`, 'good');
      return;
    }
    const slot = this.layout.plots[id];
    this.floatText(slot.gx + 0.5, slot.gy + 0.5, `${CROPS[p.crop].name} ${Math.floor(p.progress * 100)}%`, 'plain');
  }

  private onAnimalClick(id: number): void {
    const a = this.state.animals[id];
    if (!a) return;
    const now = this.time.now;
    if (now - (this.petCooldown.get(id) ?? 0) < 1000) return;
    this.petCooldown.set(id, now);
    a.timer = Math.min(a.timer + 0.9, 30);
    this.animals.hop(id);
    this.floatText(a.gx, a.gy, '❤️', 'good');
  }

  private onWildClick(id: number): void {
    const name = this.wildlife?.greet(id);
    if (name) this.floatText(this.layout.workerSpawn.gx + id * 0.3, this.layout.workerSpawn.gy, `你好，${name}！`, 'plain');
  }

  private onSpecialistClick(id: string): void {
    const spec = id as SpecialistId;
    const def = SPECIALISTS[spec];
    if (!def) return;
    const lv = this.state.specialists[spec]?.level ?? 0;
    this.floatText(
      this.layout.workerSpawn.gx,
      this.layout.workerSpawn.gy,
      lv > 0 ? `${def.icon}${def.name} Lv.${lv}` : `${def.name}尚未雇佣`,
      'plain'
    );
    bus.emit('ui:open-specialists', spec);
  }

  private onBuildingClick(id: BuildingId): void {
    const def = BUILDINGS[id];
    toast(`${def.icon} ${def.name}：点击下方「工坊」查看详情`, 'plain');
    bus.emit('ui:open-buildings', id);
  }

  private onSimEvent(e: SimEvent): void {
    this.floatText(e.gx, e.gy, e.text, e.tone ?? 'plain');
  }

  private floatText(gx: number, gy: number, text: string, tone: string): void {
    if (this.floatCount > 20) return;
    this.floatCount += 1;
    const x = isoX(gx, gy);
    const y = isoY(gx, gy) - 12;

    const label = this.add
      .text(x, y, text, {
        fontFamily: FONT_STACK,
        fontSize: '14px',
        fontStyle: 'bold',
        color: TONE_COLOR[tone] ?? TONE_COLOR.plain,
        stroke: '#2b1d12',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(9600)
      .setScale(0.85);

    this.tweens.add({ targets: label, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: label,
      y: y - 36,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        label.destroy();
        this.floatCount = Math.max(0, this.floatCount - 1);
      }
    });
  }

  /** 目标卡「找成熟农田」：镜头飞过去并圈出来 */
  private focusRipePlot(): void {
    let idx = this.state.plots.findIndex((p) => p?.crop && p.stage >= 3);
    let hint = '这块地已经成熟，点它就能收获';
    if (idx < 0) {
      idx = this.state.plots.findIndex((p) => p && !p.crop);
      hint = '这块地还是空的，点它种下当前选中的作物';
    }
    if (idx < 0) {
      toast('暂时没有可操作的农田，稍等作物长成', 'plain');
      return;
    }
    const slot = this.layout.plots[idx];
    if (!slot) return;
    const c = tileCenter(slot.gx, slot.gy);
    this.cameras.main.pan(c.x, c.y - 30, 520, 'Sine.easeInOut');
    const ring = this.add.ellipse(c.x, c.y, 76, 38);
    ring.setStrokeStyle(3, 0xffe08a, 0.95).setFillStyle().setDepth(c.y + 6);
    this.tweens.add({
      targets: ring,
      alpha: 0.15,
      duration: 260,
      yoyo: true,
      repeat: 4,
      onComplete: () => ring.destroy()
    });
    toast(hint, 'good', '👆');
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    this.state.playTime += dt;

    this.sim.step(dt, (e) => this.onSimEvent(e));

    this.plots.update(time);
    this.animals.update(time);
    this.buildings.update(time);
    this.workers.update(dt, time);
    this.specialists.update(dt, time);
    this.frontier?.tick(time);
    this.wildlife?.update(time, dt);
    this.weather.setWeather(this.state.weather.id);
    this.weather.sync(this.cameras.main);
    this.dayNight.sync(this.cameras.main);
    this.dayNight.update(time, this.state.playTime);
    this.decor.setNight(this.dayNight.darkness);
    this.decor.syncFences(this.state);
  }
}
