// Weather: storm strength over the night, rain, lightning and gusts.
import { CONFIG as C } from './config.js';
import { clamp, lerp, rand, randRange, smooth, HZ, H, depthAt } from './util.js';

export function stormAt(p) {
  const S = C.storm;
  const rise = lerp(S.start, 1, smooth(0, S.peakAt, p));
  return rise * (1 - 0.75 * smooth(S.clearFrom, 1.02, p));
}

export class Weather {
  constructor() {
    this.rain = [];
    this.reset();
  }

  reset() {
    this.storm = C.storm.start;
    this.flash = 0;
    this.flashT = -1;
    this.nextLightning = randRange(C.lightning.firstAfter);
    this.bolt = null;
    this.gust = null;
    this.nextGust = randRange(C.gust.intervalCalm);
    this.windT = Math.random() * 100;
    this.cloudX = 0;
    this.waveT = 0;
    this.thunderIn = -1;
    this.thunderPower = 1;
    this.lightningCount = 0;
  }

  // Rain is spawned across the visible part of the world.
  syncRain(view, count) {
    const r = this.rain;
    while (r.length < count) r.push(this.newDrop(view, true));
    if (r.length > count) r.length = count;
  }

  newDrop(view, anywhere) {
    // Each drop falls toward a point on the sea: nearer drops are longer and faster.
    const endY = rand(HZ - 40, view.y1 + 20);
    const d = clamp(depthAt(endY), 0.05, 1.2);
    const y = anywhere ? rand(view.y0 - 50, endY) : view.y0 - rand(10, 200);
    return {
      x: rand(view.x0 - 100, view.x1 + 300),
      y, endY,
      len: 10 + 26 * d,
      speed: 700 + 900 * d,
      w: 0.6 + 1.1 * d,
    };
  }

  scheduleLightning(sec) {
    if (this.flashT < 0 || this.flashT > 1) this.nextLightning = Math.min(this.nextLightning, sec);
  }

  strike(audio) {
    this.flashT = 0;
    this.lightningCount++;
    const x = rand(420, 1500);
    const pts = [];
    let px = x, py = -80;
    const endY = HZ + rand(-6, 14);
    while (py < endY) {
      pts.push([px, py]);
      py += rand(18, 42);
      px += rand(-26, 26);
    }
    pts.push([px, endY]);
    const branches = [];
    for (let i = 0; i < 3; i++) {
      const s = pts[2 + Math.floor(Math.random() * (pts.length - 4))];
      if (!s) continue;
      const b = [[s[0], s[1]]];
      let bx = s[0], by = s[1];
      const dir = Math.random() < 0.5 ? -1 : 1;
      for (let j = 0; j < 4; j++) { bx += dir * rand(10, 30); by += rand(14, 30); b.push([bx, by]); }
      branches.push(b);
    }
    this.bolt = { pts, branches };
    this.thunderIn = rand(0.35, 1.2);
    this.thunderPower = rand(0.7, 1);
    audio && audio.crack();
  }

  // Flash brightness curve for a strike: flicker, flicker, then fade.
  static flashCurve(t) {
    if (t < 0) return 0;
    if (t < 0.07) return 1;
    if (t < 0.13) return 0.25;
    if (t < 0.22) return 0.9;
    if (t < 0.28) return 0.45;
    return Math.max(0, 0.75 * Math.exp(-(t - 0.28) * 5.5));
  }

  update(dt, storm, view, opts) {
    this.storm = storm;
    this.windT += dt;
    this.waveT += dt * (0.75 + 0.6 * storm);
    this.cloudX += dt * (14 + 40 * storm);

    // Lightning
    if (opts.lightning) {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.strike(opts.audio);
        this.nextLightning = opts.ghostActive ? randRange(C.lightning.ghostInterval) : randRange(C.lightning.interval);
      }
    }
    if (this.flashT >= 0) {
      this.flashT += dt;
      this.flash = Weather.flashCurve(this.flashT);
      if (this.flashT > 1.6) { this.flashT = -1; this.flash = 0; this.bolt = null; }
    }
    if (this.thunderIn > 0) {
      this.thunderIn -= dt;
      if (this.thunderIn <= 0) opts.audio && opts.audio.thunder(this.thunderPower);
    }

    // Gusts: a warning, then a shove.
    if (this.gust) {
      this.gust.t += dt;
      if (this.gust.phase === 'warn' && this.gust.t >= C.gust.warnSec) {
        this.gust.phase = 'blow'; this.gust.t = 0;
        opts.audio && opts.audio.gust(this.gust.dir);
      } else if (this.gust.phase === 'blow' && this.gust.t >= C.gust.blowSec) {
        this.gust = null;
      }
    } else if (opts.gusts) {
      this.nextGust -= dt;
      if (this.nextGust <= 0) {
        this.gust = { phase: 'warn', t: 0, dir: Math.random() < 0.5 ? -1 : 1, force: randRange(C.gust.force) * (0.55 + 0.6 * storm) };
        const calm = C.gust.intervalCalm, wild = C.gust.intervalStorm;
        const s = smooth(0.3, 1, storm);
        this.nextGust = rand(lerp(calm[0], wild[0], s), lerp(calm[1], wild[1], s));
      }
    }

    // Rain
    const count = Math.round(lerp(C.rain.min, C.rain.max, storm) * (opts.rainMult ?? 1));
    this.syncRain(view, count);
    const vxFactor = -(0.22 + 0.25 * storm);
    for (const d of this.rain) {
      d.y += d.speed * dt;
      d.x += d.speed * vxFactor * dt;
      if (d.y > d.endY) {
        if (opts.splash && Math.random() < 0.12 && d.endY > HZ) opts.splash(d.x, d.endY, d.w);
        Object.assign(d, this.newDrop(view, false));
      }
    }
    this.rainSlant = vxFactor;
  }

  // Torque the weather puts on the lens this frame.
  torque(gustMult = 1) {
    const t = this.windT, s = this.storm;
    let tq = (Math.sin(t * 1.7) * 0.6 + Math.sin(t * 3.1 + 1.3) * 0.3 + Math.sin(t * 0.53) * 0.5) * C.beam.windJitter * s;
    if (this.gust && this.gust.phase === 'blow') {
      const env = Math.sin((this.gust.t / C.gust.blowSec) * Math.PI);
      tq += this.gust.dir * this.gust.force * env * gustMult;
    }
    return tq;
  }
}
