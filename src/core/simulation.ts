import { add, big, gte, scale, sub, toNumber, type Big } from './bignum';
import { ANIMALS } from '../data/animals';
import { BUILDINGS, GOODS } from '../data/buildings';
import { CROPS } from '../data/crops';
import { BUILDING_SIZE, layoutOf, type MapLayout } from '../data/layout';
import { pickNextWeather, WEATHERS } from '../data/weather';
import { addItem, craftSpeed, haveItem, modsOf, sellValue, takeItem, weatherOf, autoSellRawSurplus } from './formulas';
import { specialistSpot, stepSpecialists } from './gathering';
import { blockedAt, buildNavGrid, buildingApproach, findPath, type NavGrid } from './navigation';
import { buildTerrain, walkable } from './terrain';
import type { BuildingId, GameState, ItemId, RawId, SimEvent, SpecialistId } from './types';

export type EmitFn = (e: SimEvent) => void;

const BUFFER_CAP = 8;
const CARRY_QTY = 3;

function slotCenter(layout: MapLayout, id: BuildingId): { gx: number; gy: number } {
  const s = layout.buildingSlots[id];
  if (!s) return { gx: layout.workerSpawn.gx, gy: layout.workerSpawn.gy };
  return { gx: s.gx + BUILDING_SIZE.w / 2, gy: s.gy + BUILDING_SIZE.h / 2 };
}

function grantGold(state: GameState, amount: Big): void {
  state.gold = add(state.gold, amount);
  state.stats.earned = add(state.stats.earned, amount);
}

export class Simulation {
  state: GameState;

  /** 自动收益速率（金币/秒），用滑动窗口采样真实产出 */
  cps = 0;
  private samples: number[] = [];
  private sampleAcc = 0;
  private sampleTimer = 0;
  private goldBefore: Big = big(0);

  /** 当前地图的导航缓存；地图等级变化或读档后重建 */
  private navSignature = '';
  private nav!: NavGrid;
  private paths = new Map<number, { key: string; points: Array<{ gx: number; gy: number }> }>();

  constructor(state: GameState) {
    this.state = state;
  }

  setState(state: GameState): void {
    this.state = state;
    this.samples = [];
    this.sampleAcc = 0;
    this.sampleTimer = 0;
    this.cps = 0;
    this.navSignature = '';
    this.paths.clear();
  }

  private ensureNav(layout: MapLayout): NavGrid {
    const signature = `${layout.tier}:${this.state.buildings.map((b) => b.id).join(',')}`;
    if (!this.nav || this.navSignature !== signature) {
      this.nav = buildNavGrid(layout, buildTerrain(layout), this.state.buildings.map((b) => b.id));
      this.navSignature = signature;
      this.paths.clear();
    }
    return this.nav;
  }

  /** 沿导航路径移动；返回是否已经抵达终点 */
  private travel(
    w: GameState['workers'][number],
    layout: MapLayout,
    tx: number,
    ty: number,
    key: string,
    speed: number,
    dt: number
  ): boolean {
    const rec = this.paths.get(w.id);
    const far = Math.hypot(tx - w.gx, ty - w.gy) > 0.14;
    if (!rec || rec.key !== key || (!rec.points.length && far)) {
      this.paths.set(w.id, {
        key,
        points: findPath(this.ensureNav(layout), w, { gx: tx, gy: ty })
      });
    }
    const points = this.paths.get(w.id)!.points;
    let budget = speed * dt;
    let guard = 0;
    while (budget > 0 && points.length && guard++ < 64) {
      const p = points[0];
      const dx = p.gx - w.gx;
      const dy = p.gy - w.gy;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-4) {
        points.shift();
        continue;
      }
      if (budget >= dist) {
        w.gx = p.gx;
        w.gy = p.gy;
        budget -= dist;
        points.shift();
      } else {
        w.gx += (dx / dist) * budget;
        w.gy += (dy / dist) * budget;
        budget = 0;
      }
    }
    return points.length === 0;
  }

  step(dtRaw: number, emit?: EmitFn): void {
    const dt = Math.min(Math.max(dtRaw, 0), 0.25);
    if (dt <= 0) return;
    const state = this.state;
    const layout = layoutOf(state);
    const mods = modsOf(state);
    const weather = weatherOf(state);
    this.goldBefore = { ...state.gold };

    /* ---------- 天气 ---------- */
    state.weather.remaining -= dt;
    if (state.weather.remaining <= 0) {
      const next = pickNextWeather(state.weather.id, Math.random());
      state.weather.id = next;
      state.weather.remaining = WEATHERS[next].duration;
      emit?.({ type: 'weather', gx: 7.5, gy: 6.2, text: `${WEATHERS[next].icon} ${WEATHERS[next].name}`, tone: 'plain' });
    }

    /* ---------- 作物生长 ---------- */
    for (const p of state.plots) {
      if (!p.crop || p.stage >= 3) continue;
      const def = CROPS[p.crop];
      p.progress += (dt * mods.grow) / def.grow;
      if (p.progress >= 1) {
        p.progress = 1;
        p.stage = 3;
      } else if (p.progress >= 0.5) {
        p.stage = 2;
      } else {
        p.stage = 1;
      }
    }

    /* ---------- 牲畜 ---------- */
    const animalGrow = (1 + state.perks.fertile * 0.06) * weather.grow;
    for (const a of state.animals) {
      const def = ANIMALS[a.type];
      a.timer += dt * animalGrow;
      if (a.timer >= def.interval) {
        a.timer -= def.interval;
        state.inventory[def.item] = Math.min(999999, state.inventory[def.item] + def.qty);
        state.stats.collected += def.qty;
        autoSellRawSurplus(state, def.item, mods.yield);
        emit?.({ type: 'animal', gx: a.gx, gy: a.gy, text: `+${def.qty}${def.icon}`, tone: 'good' });
      }

      const z = layout.pens[a.type];
      if (!z) continue;

      a.moveTimer -= dt;
      if (a.moveTimer <= 0) {
        a.moveTimer = 1.6 + Math.random() * 2.4;
        if (Math.random() < 0.35) {
          a.dirX = 0;
          a.dirY = 0;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const sp = 0.28 + Math.random() * 0.22;
          a.dirX = Math.cos(ang) * sp;
          a.dirY = Math.sin(ang) * sp;
        }
      }
      if (a.dirX || a.dirY) {
        const nav = this.ensureNav(layout);
        const nx = a.gx + a.dirX * dt;
        const ny = a.gy + a.dirY * dt;
        if (walkable(nav.terrain, Math.floor(nx), Math.floor(ny))) {
          a.gx = nx;
          a.gy = ny;
        } else {
          // 撞到水/岩石就掉头，避免动物踩进水里或山体上
          a.dirX *= -1;
          a.dirY *= -1;
        }
        const minX = z.gx + 0.35;
        const maxX = z.gx + z.w - 0.35;
        const minY = z.gy + 0.35;
        const maxY = z.gy + z.h - 0.35;
        if (a.gx < minX || a.gx > maxX) {
          a.dirX *= -1;
          a.gx = Math.min(maxX, Math.max(minX, a.gx));
        }
        if (a.gy < minY || a.gy > maxY) {
          a.dirY *= -1;
          a.gy = Math.min(maxY, Math.max(minY, a.gy));
        }
      }
    }

    /* ---------- 工人 ---------- */
    const workerSpeed = 2.35 * mods.worker;
    const nav = this.ensureNav(layout);

    for (const w of state.workers) {
      switch (w.phase) {
        case 'idle': {
          // 1. 优先给缺料的工坊补货（原料或成品都可以，支持二级加工）
          let target: GameState['buildings'][number] | null = null;
          let bestNeed = 0;
          let bestItem: ItemId | null = null;
          for (const b of state.buildings) {
            const def = BUILDINGS[b.id];
            for (const inp of def.inputs) {
              const have = haveItem(state, inp.id);
              const buf = b.buffers[inp.id] ?? 0;
              const need = BUFFER_CAP - buf;
              if (have > 0 && need > bestNeed) {
                bestNeed = need;
                bestItem = inp.id;
                target = b;
              }
            }
          }
          if (target && bestItem) {
            const take = takeItem(state, bestItem, Math.min(CARRY_QTY, bestNeed));
            if (take > 0) {
              w.carry = { id: bestItem, qty: take };
              w.targetId = state.buildings.indexOf(target);
              w.phase = 'toBuilding';
              break;
            }
          }

          // 2. 收获成熟作物
          const ripe = state.plots.find((p) => p.stage === 3);
          if (ripe) {
            w.targetId = ripe.id;
            w.phase = 'toPlot';
            break;
          }

          // 3. 补种空地
          const empty = state.plots.find((p) => !p.crop);
          if (empty) {
            w.targetId = empty.id;
            w.phase = 'toPlot';
            break;
          }

          // 4. 闲逛
          w.timer -= dt;
          if (w.timer <= 0) {
            w.timer = 2 + Math.random() * 3;
            w.targetId = -1;
            w.phase = 'wander';
            w.carry = null;
          }
          break;
        }

        case 'wander': {
          const spawn = layout.workerSpawn;
          let tx = spawn.gx + Math.sin(w.id * 2.7 + w.timer) * 1.6;
          let ty = spawn.gy + Math.cos(w.id * 1.9 + w.timer) * 1.1;
          if (blockedAt(nav, tx, ty)) {
            tx = Math.floor(spawn.gx) + 0.5;
            ty = Math.floor(spawn.gy) + 0.5;
          }
          if (this.travel(w, layout, tx, ty, 'wander', workerSpeed, dt)) {
            w.phase = 'idle';
            w.timer = 1.2 + Math.random() * 2.5;
          }
          break;
        }

        case 'toPlot': {
          const p = state.plots[w.targetId];
          if (!p) {
            w.phase = 'idle';
            w.targetId = -1;
            break;
          }
          const slot = layout.plots[p.id];
          if (!slot) {
            w.phase = 'idle';
            break;
          }
          if (this.travel(w, layout, slot.gx + 0.5, slot.gy + 0.5, `plot:${p.id}`, workerSpeed, dt)) {
            w.phase = 'workPlot';
            w.timer = 0.32 / mods.worker;
          }
          break;
        }

        case 'workPlot': {
          w.timer -= dt;
          if (w.timer > 0) break;
          const p = state.plots[w.targetId];
          if (p) {
            const slot = layout.plots[p.id];
            if (p.stage === 3 && p.crop) {
              const def = CROPS[p.crop];
              const amount = Math.max(1, Math.round(def.yield * mods.yield));
              state.inventory[p.crop] = Math.min(999999, state.inventory[p.crop] + amount);
              state.stats.harvested += amount;
              autoSellRawSurplus(state, p.crop, mods.yield);
              emit?.({ type: 'harvest', gx: slot.gx + 0.5, gy: slot.gy + 0.5, text: `+${amount}${def.icon}`, tone: 'good' });
              // 自动补种当前选中作物
              const sel = state.selectedCrop;
              const unlocked = gte(state.stats.earned, big(CROPS[sel].unlockEarned));
              p.crop = unlocked ? sel : 'wheat';
              p.stage = 1;
              p.progress = 0.02;
            } else if (!p.crop) {
              const sel = state.selectedCrop;
              p.crop = sel;
              p.stage = 1;
              p.progress = 0.02;
              emit?.({ type: 'plant', gx: slot.gx + 0.5, gy: slot.gy + 0.5, text: `🌱${CROPS[sel].name}`, tone: 'plain' });
            }
          }
          w.phase = 'idle';
          w.targetId = -1;
          break;
        }

        case 'toBuilding': {
          const b = state.buildings[w.targetId];
          if (!b) {
            if (w.carry) {
              addItem(state, w.carry.id, w.carry.qty);
              w.carry = null;
            }
            w.phase = 'idle';
            break;
          }
          const c = buildingApproach(nav, layout, b.id);
          if (this.travel(w, layout, c.gx, c.gy, `building:${b.id}`, workerSpeed, dt)) {
            w.phase = 'deliver';
            w.timer = 0.28 / mods.worker;
          }
          break;
        }

        case 'deliver': {
          w.timer -= dt;
          if (w.timer > 0) break;
          const b = state.buildings[w.targetId];
          if (b && w.carry) {
            const cur = b.buffers[w.carry.id] ?? 0;
            const space = Math.max(0, BUFFER_CAP - cur);
            const put = Math.min(space, w.carry.qty);
            b.buffers[w.carry.id] = cur + put;
            const back = w.carry.qty - put;
            if (back > 0) addItem(state, w.carry.id, back);
            const c = slotCenter(layout, b.id);
            emit?.({ type: 'deliver', gx: c.gx, gy: c.gy, text: `投料 +${put}`, tone: 'plain' });
          }
          w.carry = null;
          w.phase = 'idle';
          w.targetId = -1;
          break;
        }
      }
    }

    /* ---------- 工坊加工 ---------- */
    for (const b of state.buildings) {
      const def = BUILDINGS[b.id];
      const ready = def.inputs.every((i) => (b.buffers[i.id] ?? 0) >= i.qty);
      if (!ready) {
        b.progress = 0;
        continue;
      }
      b.progress += (dt * craftSpeed(state, b.level)) / def.craftTime;
      if (b.progress >= 1) {
        b.progress = 0;
        for (const i of def.inputs) {
          b.buffers[i.id] = Math.max(0, (b.buffers[i.id] ?? 0) - i.qty);
        }
        state.goods[def.output] += 1;
        state.stats.crafted += 1;
        b.lastOutputAt = Date.now();
        const c = slotCenter(layout, b.id);
        emit?.({ type: 'craft', gx: c.gx, gy: c.gy - 0.2, text: `+1${GOODS[def.output].icon}`, tone: 'gold' });

        // 自动出售：优先保留订单所需的份额
        if (state.autoSell[def.output]) {
          const reserved = state.orders
            .filter((o) => o.need.id === def.output)
            .reduce((s, o) => s + o.need.qty, 0);
          if (state.goods[def.output] > reserved) {
            state.goods[def.output] -= 1;
            grantGold(state, scale(big(sellValue(state, def.output)), mods.yield));
          }
        }
      }
    }

    /* ---------- 专职精灵采集 ---------- */
    stepSpecialists(state, dt, emit, (id: SpecialistId) => specialistSpot(layout, id));

    /* ---------- 产能采样 ---------- */
    const delta = toNumber(sub(state.gold, this.goldBefore));
    if (Number.isFinite(delta) && delta > 0) this.sampleAcc += delta;
    this.sampleTimer += dt;
    if (this.sampleTimer >= 1) {
      this.samples.push(this.sampleAcc / this.sampleTimer);
      if (this.samples.length > 8) this.samples.shift();
      this.sampleAcc = 0;
      this.sampleTimer = 0;
      this.cps = this.samples.reduce((s, v) => s + v, 0) / this.samples.length;
    }
  }

  /** 离线结算：按步长快进，返回期间金币收益 */
  runOffline(seconds: number, capSeconds: number, emit?: EmitFn): { seconds: number; gold: number } {
    const total = Math.max(0, Math.min(seconds, capSeconds));
    if (total < 5) return { seconds: 0, gold: 0 };
    const before = { ...this.state.gold };
    const stepSize = total > 120 ? 2 : 0.5;
    let left = total;
    let guard = 0;
    while (left > 0 && guard < 90000) {
      const dt = Math.min(stepSize, left);
      this.step(dt, emit);
      left -= dt;
      guard += 1;
    }
    const gained = toNumber(sub(this.state.gold, before));
    return { seconds: total, gold: Number.isFinite(gained) ? gained : 0 };
  }
}
