/** 像素绘制工具：所有贴图在 1x 画布上以整数坐标绘制，靠 Phaser 的 pixelArt 放大 */

export function css(color: number, alpha = 1): string {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

export function shade(color: number, f: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((color >> 16) & 0xff) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((color >> 8) & 0xff) * f)));
  const b = Math.min(255, Math.max(0, Math.round((color & 0xff) * f)));
  return (r << 16) | (g << 8) | b;
}

export function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Pt = [number, number];

export class PixelCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 2D 画布');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  px(x: number, y: number, color: number, alpha = 1): void {
    this.ctx.fillStyle = css(color, alpha);
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    this.ctx.fillStyle = css(color, alpha);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  frame(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    this.rect(x, y, w, 1, color, alpha);
    this.rect(x, y + h - 1, w, 1, color, alpha);
    this.rect(x, y, 1, h, color, alpha);
    this.rect(x + w - 1, y, 1, h, color, alpha);
  }

  poly(points: Pt[], color: number, alpha = 1): void {
    const c = this.ctx;
    c.fillStyle = css(color, alpha);
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.closePath();
    c.fill();
  }

  strokePoly(points: Pt[], color: number, thickness = 1, alpha = 1): void {
    const c = this.ctx;
    c.strokeStyle = css(color, alpha);
    c.lineWidth = thickness;
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.closePath();
    c.stroke();
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: number, alpha = 1): void {
    const c = this.ctx;
    c.fillStyle = css(color, alpha);
    c.beginPath();
    c.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    c.fill();
  }

  line(x0: number, y0: number, x1: number, y1: number, color: number, thickness = 1, alpha = 1): void {
    const c = this.ctx;
    c.strokeStyle = css(color, alpha);
    c.lineWidth = thickness;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }

  /** 在矩形内撒噪点，用于草地/土壤质感 */
  noise(seed: number, x: number, y: number, w: number, h: number, colors: number[], density = 0.18): void {
    const rnd = mulberry32(seed);
    const count = Math.floor(w * h * density);
    for (let i = 0; i < count; i++) {
      const px = x + Math.floor(rnd() * w);
      const py = y + Math.floor(rnd() * h);
      const c = colors[Math.floor(rnd() * colors.length)];
      this.px(px, py, c);
    }
  }

  /** 在菱形区域内撒噪点（等轴瓦片专用） */
  noiseDiamond(seed: number, cx: number, cy: number, hw: number, hh: number, colors: number[], density = 0.2): void {
    const rnd = mulberry32(seed);
    const count = Math.floor(hw * hh * density);
    for (let i = 0; i < count; i++) {
      const dx = (rnd() * 2 - 1) * hw;
      const dy = (rnd() * 2 - 1) * hh;
      if (Math.abs(dx) / hw + Math.abs(dy) / hh > 1) continue;
      this.px(cx + dx, cy + dy, colors[Math.floor(rnd() * colors.length)]);
    }
  }

  text(text: string, x: number, y: number, color: number, size = 8, align: CanvasTextAlign = 'center'): void {
    const c = this.ctx;
    c.font = `bold ${size}px monospace`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = css(color);
    c.fillText(text, x, y);
  }

  toCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}

/** 等轴测投影：把网格局部坐标 (u,v,z) 映射到画布像素 */
export function isoProject(originX: number, originY: number, u: number, v: number, z: number, tw = 64, th = 32): Pt {
  return [originX + (u - v) * (tw / 2), originY + (u + v) * (th / 2) - z];
}
