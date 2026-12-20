// A 2D camera that eases toward a world rectangle, fitted inside the free screen area.
import { damp } from './util.js';

export class Camera {
  constructor() {
    this.cur = { x: 900, y: 450, z: 1, ax: 0, ay: 0 };
    this.tgt = { ...this.cur };
    this.W = 1; this.H = 1;
    this.rect = { x: 0, y: 0, w: 1600, h: 900 };
    this.pads = {};
    this.speed = 2.6;
  }

  resize(W, H) {
    this.W = W; this.H = H;
    this.focus(this.rect, this.pads, true);
  }

  focus(rect, pads = {}, instant = false, speed = 2.6) {
    this.rect = rect; this.pads = pads; this.speed = speed;
    const l = pads.l || 0, r = pads.r || 0, t = pads.t || 0, b = pads.b || 0;
    const aw = Math.max(80, this.W - l - r);
    const ah = Math.max(80, this.H - t - b);
    const z = Math.min(aw / rect.w, ah / rect.h);
    this.tgt = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, z, ax: l + aw / 2, ay: t + ah / 2 };
    if (instant) this.cur = { ...this.tgt };
  }

  update(dt) {
    for (const k of ['x', 'y', 'z', 'ax', 'ay']) this.cur[k] = damp(this.cur[k], this.tgt[k], this.speed, dt);
  }

  apply(ctx, dpr) {
    const c = this.cur;
    ctx.setTransform(dpr * c.z, 0, 0, dpr * c.z, dpr * (c.ax - c.x * c.z), dpr * (c.ay - c.y * c.z));
  }

  toScreen(wx, wy) {
    const c = this.cur;
    return [(wx - c.x) * c.z + c.ax, (wy - c.y) * c.z + c.ay];
  }

  // World-space bounds of what's on screen (for culling and full-bleed fills).
  view() {
    const c = this.cur;
    const x0 = c.x - c.ax / c.z, y0 = c.y - c.ay / c.z;
    return { x0, y0, x1: x0 + this.W / c.z, y1: y0 + this.H / c.z };
  }
}
