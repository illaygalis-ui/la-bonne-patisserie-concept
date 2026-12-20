// A light-weight particle pool: spray, debris, sparks, bubbles, flares.
import { rand } from './util.js';

const MAX = 900;

export class Particles {
  constructor() {
    this.list = [];
  }
  clear() { this.list.length = 0; }

  add(p) {
    if (this.list.length >= MAX) this.list.shift();
    p.age = 0;
    p.g ??= 0;
    p.drag ??= 0;
    this.list.push(p);
  }

  // type: 'spray' (sea foam; hidden=true means only visible in light), 'spark', 'debris', 'bubble', 'flare', 'splash'
  spray(x, y, n, power, hidden, scale = 1) {
    for (let i = 0; i < n; i++) {
      this.add({
        type: 'spray', hidden, x: x + rand(-10, 10) * scale, y,
        vx: rand(-60, 60) * power * scale, vy: -rand(60, 190) * power * scale,
        g: 380 * scale, life: rand(0.5, 1.0), size: rand(1, 2.6) * scale,
      });
    }
  }
  sparks(x, y, n = 26) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(60, 260);
      this.add({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, g: 160, drag: 2.2, life: rand(0.5, 1.1), size: rand(1.4, 3.2) });
    }
  }
  debris(x, y, scale) {
    for (let i = 0; i < 18; i++) {
      this.add({ type: 'debris', x, y, vx: rand(-120, 120) * scale, vy: -rand(40, 220) * scale, g: 420 * scale, drag: 0.6, life: rand(0.8, 1.6), size: rand(1.5, 4) * scale, rot: rand(0, 6), vr: rand(-8, 8) });
    }
    for (let i = 0; i < 30; i++) {
      this.add({ type: 'spray', hidden: false, x: x + rand(-14, 14) * scale, y, vx: rand(-90, 90) * scale, vy: -rand(80, 280) * scale, g: 420 * scale, life: rand(0.6, 1.2), size: rand(1.5, 3.4) * scale });
    }
  }
  bubbles(x, y, scale) {
    for (let i = 0; i < 2; i++) {
      this.add({ type: 'bubble', x: x + rand(-16, 16) * scale, y: y + rand(-2, 4), vx: rand(-6, 6), vy: -rand(4, 14), life: rand(0.5, 1.1), size: rand(1, 2.6) * scale });
    }
  }
  flare(x, y) {
    this.add({ type: 'flare', x, y, vx: rand(-20, 20), vy: -rand(300, 360), g: 120, drag: 0.4, life: 3.2, size: 3 });
  }
  splash(x, y, w) {
    this.add({ type: 'splash', x, y, vx: 0, vy: 0, life: 0.25, size: w * 2.2 });
  }

  update(dt) {
    const L = this.list;
    const trail = [];
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy += p.g * dt;
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
      if (p.type === 'flare' && Math.random() < 0.5) {
        // falling sparks trailing the distress flare
        trail.push({ type: 'spark', red: true, x: p.x, y: p.y, vx: rand(-15, 15), vy: rand(10, 40), g: 60, life: rand(0.3, 0.7), size: rand(0.8, 1.6) });
      }
      L[j++] = p;
    }
    L.length = j;
    for (const p of trail) this.add(p);
  }
}
