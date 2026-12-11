/**
 * 极简大数（尾数 + 十进制指数）
 * 放置类游戏后期金币会轻易突破 Number.MAX_SAFE_INTEGER，
 * 这里用 { m, e } 表示 value = m * 10^e（m ∈ [1,10)），
 * 保证 JSON 可直接序列化，存档不需要额外编码。
 */

export interface Big {
  m: number;
  e: number;
}

export const ZERO: Big = { m: 0, e: 0 };
export const ONE: Big = { m: 1, e: 0 };

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td'];

function norm(m: number, e: number): Big {
  if (!Number.isFinite(m) || m <= 0) return { m: 0, e: 0 };
  if (!Number.isFinite(e)) return { m: 0, e: 0 };
  while (m >= 10) {
    m /= 10;
    e += 1;
  }
  while (m < 1) {
    m *= 10;
    e -= 1;
  }
  return { m, e };
}

export function big(n: number): Big {
  return norm(n, 0);
}

export function isZero(a: Big): boolean {
  return a.m === 0;
}

export function add(a: Big, b: Big): Big {
  if (a.m === 0) return { ...b };
  if (b.m === 0) return { ...a };
  const [hi, lo] = a.e >= b.e ? [a, b] : [b, a];
  const d = hi.e - lo.e;
  if (d > 17) return { ...hi };
  return norm(hi.m + lo.m / Math.pow(10, d), hi.e);
}

export function sub(a: Big, b: Big): Big {
  if (b.m === 0) return { ...a };
  if (cmp(a, b) <= 0) return { ...ZERO };
  const d = a.e - b.e;
  if (d > 17) return { ...a };
  return norm(a.m - b.m / Math.pow(10, d), a.e);
}

export function mul(a: Big, b: Big): Big {
  if (a.m === 0 || b.m === 0) return { ...ZERO };
  return norm(a.m * b.m, a.e + b.e);
}

export function div(a: Big, b: Big): Big {
  if (b.m === 0) return { ...ZERO };
  if (a.m === 0) return { ...ZERO };
  return norm(a.m / b.m, a.e - b.e);
}

export function scale(a: Big, k: number): Big {
  if (a.m === 0 || k === 0) return { ...ZERO };
  return norm(a.m * k, a.e);
}

export function cmp(a: Big, b: Big): number {
  if (a.m === 0 && b.m === 0) return 0;
  if (a.m === 0) return -1;
  if (b.m === 0) return 1;
  if (a.e !== b.e) return a.e > b.e ? 1 : -1;
  if (a.m === b.m) return 0;
  return a.m > b.m ? 1 : -1;
}

export const gte = (a: Big, b: Big) => cmp(a, b) >= 0;
export const gt = (a: Big, b: Big) => cmp(a, b) > 0;
export const lte = (a: Big, b: Big) => cmp(a, b) <= 0;
export const lt = (a: Big, b: Big) => cmp(a, b) < 0;

export function pow(a: Big, p: number): Big {
  if (a.m === 0) return { ...ZERO };
  if (p === 0) return { ...ONE };
  const l = (Math.log10(a.m) + a.e) * p;
  const e = Math.floor(l);
  return norm(Math.pow(10, l - e), e);
}

export function log10(a: Big): number {
  if (a.m === 0) return -Infinity;
  return Math.log10(a.m) + a.e;
}

export function toNumber(a: Big): number {
  if (a.m === 0) return 0;
  const v = a.m * Math.pow(10, a.e);
  return Number.isFinite(v) ? v : Number.MAX_VALUE;
}

export function floorBig(a: Big): Big {
  if (a.m === 0) return { ...ZERO };
  if (a.e >= 15) return { ...a };
  return big(Math.floor(a.m * Math.pow(10, a.e)));
}

/** 从任意来源（存档/数字/对象）安全还原 */
export function toBig(v: unknown): Big {
  if (typeof v === 'number') return big(v);
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isFinite(n)) return big(n);
    const m = v.match(/^([\d.]+)e([+-]?\d+)$/i);
    if (m) return norm(Number(m[1]), Number(m[2]));
    return { ...ZERO };
  }
  if (v && typeof v === 'object') {
    const o = v as { m?: unknown; e?: unknown };
    const m = Number(o.m);
    const e = Number(o.e);
    if (Number.isFinite(m) && Number.isFinite(e)) return norm(m, e);
  }
  return { ...ZERO };
}

/** 金币格式化：1.23K / 4.56M / 7.89B… */
export function fmt(a: Big, decimals = 2): string {
  if (a.m === 0) return '0';
  if (a.e < 0) return (a.m * Math.pow(10, a.e)).toFixed(2);
  const idx = Math.floor(a.e / 3);
  if (idx === 0) {
    const v = a.m * Math.pow(10, a.e);
    if (v >= 100) return Math.floor(v).toString();
    if (v >= 10) return v.toFixed(1).replace(/\.0$/, '');
    return v.toFixed(2).replace(/\.?0+$/, '');
  }
  if (idx < SUFFIX.length) {
    const v = a.m * Math.pow(10, a.e - idx * 3);
    const d = v >= 100 ? 0 : v >= 10 ? 1 : decimals;
    return v.toFixed(d) + SUFFIX[idx];
  }
  return `${a.m.toFixed(2)}e${a.e}`;
}

/** 整数格式化（库存、数量） */
export function fmtInt(n: number): string {
  if (n < 1000) return Math.floor(n).toString();
  if (n < 1e6) return (n / 1000).toFixed(n < 1e4 ? 1 : 0) + 'K';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M';
  return (n / 1e9).toFixed(1) + 'B';
}
