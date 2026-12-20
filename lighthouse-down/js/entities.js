// Entities: rocks, ships, oil barrels and the lifeboat.
// Ships steer on the water plane ("ground space"): screen-y × K.
import { CONFIG as C } from './config.js';
import { clamp, rand, angleDiff, persp, HZ, H, K, waveH } from './util.js';

let nextId = 1;

export class Rock {
  constructor(x, y, baseR) {
    this.id = nextId++;
    this.kind = 'rock';
    this.x = x;
    this.y = y;
    this.r = baseR * persp(y);
    this.h = this.r * rand(0.9, 1.4);
    // silhouette points above the waterline, left → right
    const n = 7;
    this.pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1;
      const top = (1 - u * u * 0.75) * rand(0.6, 1.05);
      this.pts.push([u * this.r, -this.h * (i === 0 || i === n ? rand(0, 0.12) : top)]);
    }
    this.lit = false;
    this.litTime = 0;
    this.unlit = 99;
    this.after = 0;        // afterimage from lightning (player memory)
    this.glow = 0;         // smoothed light amount, for spray / visuals
    this.sprayIn = rand(0, 2);
    this.phase = rand(0, 6.28);
    this.tutorial = false;
    this.surfacing = 0;    // newly surfaced rocks rise out of the sea
  }
  get gy() { return this.y * K; }
}

export class Ship {
  constructor(type, x, y, speedMult) {
    this.id = nextId++;
    this.kind = 'ship';
    this.type = type;
    this.spec = C.ships.types[type];
    this.x = x;
    this.gy = y * K;
    this.heading = Math.atan2((C.harbour.y - y) * K, C.harbour.x - x);
    this.speedMult = speedMult;
    this.state = 'sail';     // sail | sinking | saved | gone
    this.memory = new Map(); // rock → seconds of memory left
    this.avoid = null;       // { rock, side }
    this.trail = [];
    this.trailTimer = 0;
    this.slow = 0;           // foghorn timer
    this.slowK = 1;
    this.sinkT = 0;
    this.fadeT = 0;
    this.phase = rand(0, 6.28);
    this.lanterns = [];
    this.bob = 0;
    this.tilt = 0;
    this.tutorial = false;
    this.rescued = false;
    this.safe = false;       // at dawn nothing sinks any more
    this.alpha = 0;          // fade-in from the horizon
  }

  get y() { return this.gy / K; }
  get scale() { return persp(this.y); }
  get radius() { return this.spec.radius * this.scale; }

  update(dt, game) {
    this.alpha = Math.min(1, this.alpha + dt * 0.8);
    const t = game.weather.waveT, storm = game.weather.storm;
    this.bob = waveH(this.x, this.y, t, storm);
    const slope = (waveH(this.x + 8, this.y, t, storm) - waveH(this.x - 8, this.y, t, storm)) / 16;
    this.tilt = -slope * 0.9 + Math.sin(game.t * 1.6 + this.phase) * 0.035 * (0.4 + storm);

    if (this.state === 'sinking') {
      this.sinkT += dt;
      if (this.sinkT > 3.6) this.state = 'gone';
      return;
    }
    if (this.state === 'saved') {
      this.fadeT += dt;
      this.x += Math.cos(this.heading) * 18 * dt;
      if (this.fadeT > 1.4) this.state = 'gone';
      return;
    }

    // ── Awareness: rocks this ship can see right now (lit long enough) ──
    const react = this.spec.reactTime;
    for (const [rock, left] of this.memory) {
      const l = left - dt;
      if (l <= 0) this.memory.delete(rock); else this.memory.set(rock, l);
    }
    for (const rock of game.rocks) {
      if (rock.lit && rock.litTime >= react && !rock.surfacing) this.memory.set(rock, this.spec.memory);
    }

    // ── Steering ──
    const H_ = C.harbour;
    const tx = this.x < H_.waypointX ? H_.waypointX : H_.x;
    const ty = H_.y * K;
    let desired = Math.atan2(ty - this.gy, tx - this.x);
    const sc = this.scale;
    const v = C.ships.baseSpeed * this.spec.speed * this.speedMult * (0.55 + 0.5 * sc);
    this.slowK += ((this.slow > 0 ? C.upgrades.foghornSlow : 1) - this.slowK) * Math.min(1, dt * 4);
    if (this.slow > 0) this.slow -= dt;
    const speed = v * this.slowK;

    const look = v * (this.spec.lookahead ?? C.ships.lookaheadSec) + 40 * sc;
    const hx = Math.cos(this.heading), hy = Math.sin(this.heading);
    const myR = this.radius;

    // drop the current avoidance once the rock is behind us or forgotten
    if (this.avoid) {
      const r = this.avoid.rock;
      const fwd = (r.x - this.x) * hx + (r.gy - this.gy) * hy;
      if (!this.memory.has(r) || fwd < -r.r) this.avoid = null;
    }
    // find the most urgent threat among known rocks
    let threat = null, threatFwd = Infinity;
    for (const rock of this.memory.keys()) {
      const rx = rock.x - this.x, ry = rock.gy - this.gy;
      const fwd = rx * hx + ry * hy;
      const lat = hx * ry - hy * rx;
      const clear = rock.r + myR + C.ships.clearance * sc;
      if (fwd > -rock.r * 0.5 && fwd < look && Math.abs(lat) < clear && fwd < threatFwd) {
        threat = rock; threatFwd = fwd;
      }
    }
    if (threat && (!this.avoid || this.avoid.rock !== threat)) {
      const base = Math.atan2(threat.gy - this.gy, threat.x - this.x);
      const dist = Math.hypot(threat.x - this.x, threat.gy - this.gy);
      const clear = threat.r + myR + C.ships.clearance * sc;
      const off = Math.asin(clamp(clear / Math.max(dist, 1), 0, 1));
      const a = Math.abs(angleDiff(base - off, desired));
      const b = Math.abs(angleDiff(base + off, desired));
      this.avoid = { rock: threat, side: a <= b ? -1 : 1 };
    }
    if (this.avoid) {
      const r = this.avoid.rock;
      const base = Math.atan2(r.gy - this.gy, r.x - this.x);
      const dist = Math.hypot(r.x - this.x, r.gy - this.gy);
      const clear = (r.r + myR + C.ships.clearance * sc) * 1.12;
      const off = dist <= clear ? Math.PI / 2 + 0.2 : Math.asin(clear / dist);
      desired = base + this.avoid.side * off;
    }

    const turn = this.spec.turnRate * (this.type === 'cargo' ? 1 : 0.8 + 0.4 * sc);
    const dh = angleDiff(desired, this.heading);
    this.heading += clamp(dh, -turn * dt, turn * dt);

    this.x += Math.cos(this.heading) * speed * dt;
    this.gy += Math.sin(this.heading) * speed * dt;
    // keep on the visible water
    const minGy = (HZ + 6) * K, maxGy = (H - 40) * K;
    if (this.gy < minGy) { this.gy = minGy; this.heading += (0 - this.heading) * dt; }
    if (this.gy > maxGy) this.gy = maxGy;

    // ── Collision (against every rock, seen or not) ──
    if (!this.safe) {
      for (const rock of game.rocks) {
        if (rock.surfacing) continue;
        const d = Math.hypot(rock.x - this.x, rock.gy - this.gy);
        if (d < rock.r * 0.85 + myR * 0.6) { game.sinkShip(this, rock); return; }
      }
    }

    // ── Arrival ──
    if (this.x > H_.entranceX && Math.abs(this.y - H_.y) < H_.mouthHalfHeight + 30) {
      game.saveShip(this);
      return;
    }
    if (this.x > H_.x + 20) { game.saveShip(this); return; }

    // ── Wake ──
    this.trailTimer -= dt;
    for (const p of this.trail) p.age += dt;
    while (this.trail.length && this.trail[0].age > 2.4) this.trail.shift();
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.07;
      const back = this.spec.length * 0.48 * sc;
      this.trail.push({ x: this.x - Math.cos(this.heading) * back, y: this.y - Math.sin(this.heading) * back / K, age: 0, s: sc });
    }
  }
}

export class Barrel {
  constructor(x, y) {
    this.id = nextId++;
    this.kind = 'barrel';
    this.x = x;
    this.y = y;
    this.vx = rand(-46, -34);
    this.vy = rand(6, 16);
    this.life = C.oil.barrelLifeSec;
    this.age = 0;
    this.phase = rand(0, 6.28);
    this.dead = false;
  }
  update(dt) {
    this.age += dt;
    this.x += this.vx * dt;
    this.y = Math.min(this.y + this.vy * dt, H - 30);
    if (this.age > this.life) this.dead = true;
  }
}

export class Lifeboat {
  constructor(fromX, fromY, toX, toY) {
    this.from = [fromX, fromY];
    this.to = [toX, toY];
    this.t = 0;
    this.dur = 2.2;
    this.dead = false;
  }
  update(dt) {
    this.t += dt;
    if (this.t > this.dur * 2 + 0.8) this.dead = true;
  }
  get pos() {
    const out = this.t < this.dur ? this.t / this.dur : this.t < this.dur + 0.8 ? 1 : Math.max(0, 1 - (this.t - this.dur - 0.8) / this.dur);
    const e = out * out * (3 - 2 * out);
    return [this.from[0] + (this.to[0] - this.from[0]) * e, this.from[1] + (this.to[1] - this.from[1]) * e, out];
  }
}
