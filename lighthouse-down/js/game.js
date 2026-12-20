// Game rules: the night, spawning, oil, sinking/saving, upgrades, tutorial, end.
import { CONFIG as C } from './config.js';
import { Ship, Rock, Barrel, Lifeboat } from './entities.js';
import { Beam } from './beam.js';
import { Weather, stormAt } from './weather.js';
import { Particles } from './particles.js';
import { clamp, lerp, rand, randRange, smooth, pick, HZ, H, K, persp, formatClock, waveH } from './util.js';

export const UPGRADES = {
  wide:     { name: 'Wider Lens',      text: 'The cone opens 22% wider.' },
  frugal:   { name: 'Trimmed Wick',    text: 'The lamp burns 20% less oil.' },
  steady:   { name: 'Gimballed Lens',  text: 'Less swing, and gusts shove a third as hard.' },
  foghorn:  { name: 'Foghorn',         text: 'Two blasts. Every ship slows for 3 seconds.' },
  lifeboat: { name: 'Lifeboat Crew',   text: 'Rows out once to rescue a sinking ship.' },
};

export class Game {
  constructor(audio, saveData, emit) {
    this.audio = audio;
    this.saveData = saveData;
    this.emit = emit;            // (type, data) → UI
    this.weather = new Weather();
    this.particles = new Particles();
    this.beam = new Beam();
    this.input = { x: 900, y: 560, active: false, taps: [] };
    this.view = { x0: 0, y0: 0, x1: C.world.width, y1: C.world.height };
    this.debugSpeed = 1;
    this.t = 0;
    this.toTitle();
  }

  // ───────────────────────────── setup ─────────────────────────────
  resetWorld() {
    this.ships = [];
    this.rocks = [];
    this.barrels = [];
    this.lifeboats = [];
    this.texts = [];
    this.rings = [];
    this.pending = [];        // delayed group spawns
    this.elapsed = 0;
    this.saved = 0;
    this.sunk = 0;
    this.oil = C.oil.start;
    this.outage = 0;
    this.lamp = 1;            // visible lamp brightness (flicker, outage, dawn)
    this.spawnTimer = 0;
    this.rockTimer = C.rocks.addEverySec;
    this.upgradesPending = 0;
    this.upgradeOpen = null;
    this.upgradeDelay = 0;
    this.timeScale = 1;
    this.targetScale = 1;
    this.shake = 0;
    this.redFlash = 0;
    this.endT = 0;
    this.dawnMix = 0;
    this.mods = { foghorns: 0, lifeboats: 0, burn: 1 };
    this.tutorial = null;
    this.endShown = false;
    this.newBest = false;
    this.taken = {};
    this.ghostSeen = false;
    this.lowOilWarned = false;
    this.beam.reset();
    this.weather.reset();
    this.particles.clear();
  }

  toTitle() {
    this.state = 'title';
    this.resetWorld();
    this.generateRocks(C.rocks.initial, null);
    this.storm = 0.55;
  }

  start() {
    this.resetWorld();
    this.state = 'playing';
    this.storm = stormAt(0);
    // Tutorial: one ship, one rock on its course, a clear lane otherwise.
    const sx = 640, sy = HZ + 22;
    const ship = new Ship('sloop', sx, sy, 1.12);
    ship.tutorial = true;
    ship.alpha = 0.4;
    this.ships.push(ship);
    const hx = C.harbour.waypointX, hy = C.harbour.y;
    const lane = { x0: sx, y0: sy, x1: hx, y1: hy };
    const rx = lerp(sx, hx, 0.42), ry = lerp(sy, hy, 0.42);
    const rock = new Rock(rx, ry, 30);
    rock.tutorial = true;
    this.rocks.push(rock);
    this.generateRocks(C.rocks.initial - 1, lane);
    this.tutorial = { step: 0, t: 0, done: false };
    this.beam.angle = this.beam.target = 0.16; // start aimed out to sea, away from the first rock
    this.input.active = false;
    this.emit('hint', { text: this.touchUI ? 'Drag across the sea to swing the beam. Light the water ahead of the ship.' : 'Move the mouse to swing the beam. Light the water ahead of the ship.' });
    this.spawnTimer = C.rules.tutorialSec;
  }

  generateRocks(n, lane) {
    const A = C.rocks.area;
    let tries = 0;
    while (n > 0 && tries++ < 4000) {
      const x = rand(A.x0, A.x1), y = rand(A.y0, A.y1);
      if (!this.rockSpotFree(x, y, lane)) continue;
      this.rocks.push(new Rock(x, y, randRange(C.rocks.radius)));
      n--;
    }
  }

  rockSpotFree(x, y, lane) {
    const hb = C.harbour;
    if (Math.hypot(x - hb.waypointX - 60, (y - hb.y) * K) < C.rocks.harbourClear) return false;
    if (x < 420 && y > 600) return false; // the cliff foot
    for (const r of this.rocks) {
      if (Math.hypot(r.x - x, (r.y - y) * K) < C.rocks.minSpacing * (0.5 + 0.5 * persp(y))) return false;
    }
    for (const s of this.ships) {
      if (Math.hypot(s.x - x, s.gy - y * K) < 160) return false;
    }
    if (lane) {
      // distance from the tutorial ship's straight course
      const ax = lane.x0, ay = lane.y0 * K, bx = lane.x1, by = lane.y1 * K;
      const px = x, py = y * K;
      const t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
      if (Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))) < 110) return false;
    }
    return true;
  }

  get progress() { return clamp(this.elapsed / C.night.durationSec, 0, 1); }
  get clock() { return formatClock(this.progress); }
  get ghostActive() { return this.ships.some((s) => s.type === 'ghost' && s.state === 'sail'); }

  // ───────────────────────────── update ─────────────────────────────
  update(dtReal) {
    this.timeScale += (this.targetScale - this.timeScale) * Math.min(1, dtReal * 7);
    const dt = dtReal * this.timeScale * this.debugSpeed;
    this.t += dt;
    this.shake = Math.max(0, this.shake - dtReal * 2.4);
    this.redFlash = Math.max(0, this.redFlash - dtReal * 1.3);

    switch (this.state) {
      case 'title': return this.updateTitle(dt);
      case 'playing': return this.updatePlaying(dt, dtReal);
      case 'dawn': return this.updateDawn(dt, dtReal);
      case 'lost': return this.updateLost(dt, dtReal);
      case 'over': return this.updateOver(dt);
    }
  }

  updateTitle(dt) {
    this.storm = 0.55;
    this.weather.update(dt, this.storm, this.view, { lightning: true, gusts: false, audio: this.audio, splash: (x, y, w) => this.particles.splash(x, y, w) });
    // the beam sweeps slowly by itself
    const a = 0.42 + Math.sin(this.t * 0.32) * 0.28;
    this.beam.target = a;
    this.beam.update(dt, this.weather.torque() * 0.5);
    this.lamp = 1;
    this.lightRocks(dt);
    this.updateFx(dt);
  }

  updatePlaying(dt, dtReal) {
    this.elapsed += dt;
    const p = this.progress;
    this.storm = stormAt(p);
    this.dawnMix = smooth(C.storm.clearFrom, 1, p) * 0.3;
    const tut = this.tutorial && !this.tutorial.done;

    this.weather.update(dt, this.storm, this.view, {
      lightning: !tut || this.tutorial.t > 8,
      gusts: !tut,
      ghostActive: this.ghostActive,
      audio: this.audio,
      splash: (x, y, w) => this.particles.splash(x, y, w),
    });

    // Beam
    if (!this.upgradeOpen) {
      if (this.input.active) this.beam.aimAt(this.input.x, this.input.y);
    }
    this.beam.update(dt, this.weather.torque(this.beam.gustMult));

    // Oil
    if (this.outage > 0) {
      this.outage -= dt;
      if (this.outage <= 0) {
        this.oil = C.oil.refillAfterOutage;
        this.audio.lampOn();
        this.emit('lampOn');
      }
    } else if (!tut || this.tutorial.step >= 3) {
      const burn = C.oil.burnPerSec * this.mods.burn * (1 + C.oil.focusBurnMult * this.beam.focus) * (1 + C.oil.stormBurn * this.storm);
      this.oil -= burn * dt;
      if (this.oil < C.oil.lowWarning && !this.lowOilWarned) {
        this.lowOilWarned = true;
        this.emit('banner', { text: 'Oil running low', sub: 'Tap the barrels saved ships leave behind', tone: 'warn' });
      }
      if (this.oil >= C.oil.lowWarning + 10) this.lowOilWarned = false;
      if (this.oil <= 0) {
        this.oil = 0;
        this.outage = C.oil.outageSec;
        this.beam.focus = 0;
        this.audio.lampOut();
        this.emit('lampOut');
      }
    }
    // lamp brightness: flicker when low, black during an outage
    let lamp = this.outage > 0 ? 0 : 1;
    if (lamp && this.oil < 12) lamp = 0.55 + 0.45 * Math.abs(Math.sin(this.t * 23) * Math.sin(this.t * 7.3));
    this.lamp += (lamp - this.lamp) * Math.min(1, dt * 18);

    this.lightRocks(dt);

    // Ships
    for (const s of this.ships) s.update(dt, this);
    this.ships = this.ships.filter((s) => s.state !== 'gone');

    // Spawning
    if (!tut || this.elapsed > C.rules.tutorialSec) this.updateSpawning(dt, p);
    for (const q of this.pending) q.t -= dt;
    for (const q of this.pending.filter((q) => q.t <= 0)) this.spawnShip(q.type, q.x, q.speed);
    this.pending = this.pending.filter((q) => q.t > 0);

    // New rocks surface as the tide drops
    this.rockTimer -= dt;
    if (this.rockTimer <= 0) {
      this.rockTimer = C.rocks.addEverySec;
      if (this.rocks.length < C.rocks.max) {
        const before = this.rocks.length;
        this.generateRocks(1, null);
        if (this.rocks.length > before) this.rocks[this.rocks.length - 1].surfacing = 1;
      }
    }

    // Barrels and taps
    this.handleTaps();
    for (const b of this.barrels) b.update(dt);
    this.barrels = this.barrels.filter((b) => {
      if (b.dead && this.tutorial && this.tutorial.step === 2) this.advanceTutorial(3);
      return !b.dead;
    });

    this.updateFx(dt);
    if (tut) this.updateTutorial(dt);

    // Upgrades
    if (this.upgradesPending > 0 && !this.upgradeOpen) {
      this.upgradeDelay -= dtReal;
      if (this.upgradeDelay <= 0) this.openUpgrade();
    }

    this.audio.setStorm(this.storm, this.t);

    // End conditions
    if (this.sunk >= C.rules.maxSinkings) this.lose();
    else if (p >= 1) this.beginDawn();
  }

  updateSpawning(dt, p) {
    this.spawnTimer -= dt;
    const sailing = this.ships.filter((s) => s.state === 'sail').length + this.pending.length;
    if (this.spawnTimer > 0 || sailing >= C.ships.maxAlive) return;
    const S = C.ships;
    this.spawnTimer = lerp(S.spawnIntervalStart, S.spawnIntervalEnd, Math.pow(p, 0.85)) * randRange(S.spawnJitter);
    let maxGroup = 1;
    for (const [from, n] of S.groupSize) if (p >= from) maxGroup = n;
    const n = Math.min(1 + Math.floor(Math.random() * maxGroup), S.maxAlive - sailing);
    const speed = lerp(1, S.speedRampEnd, p);
    const x0 = randRange(S.spawnXRange);
    for (let i = 0; i < n; i++) {
      const type = this.pickType(p);
      const x = clamp(x0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * rand(80, 130), S.spawnXRange[0] - 40, S.spawnXRange[1] + 60);
      if (i === 0) this.spawnShip(type, x, speed);
      else this.pending.push({ t: i * rand(0.8, 1.6), type, x, speed });
    }
  }

  pickType(p) {
    const S = C.ships;
    const r = Math.random();
    if (p >= S.ghostFrom && r < S.ghostChance && !this.ghostActive && !this.pending.some((q) => q.type === 'ghost')) return 'ghost';
    const r2 = Math.random();
    if (p >= S.cargoFrom && r2 < S.cargoChance) return 'cargo';
    if (p >= S.fishingFrom && r2 < S.cargoChance + S.fishingChance) return 'fishing';
    return 'sloop';
  }

  spawnShip(type, x, speed) {
    if (type === 'ghost' && this.ghostActive) type = 'sloop';
    const s = new Ship(type, x, HZ + rand(10, 22), speed);
    this.ships.push(s);
    if (type === 'ghost') {
      this.weather.scheduleLightning(rand(1.2, 2.4));
      if (!this.ghostSeen) {
        this.ghostSeen = true;
        this.emit('banner', { text: 'A ghost ship', sub: 'No lantern, no hull in the beam. Only lightning shows her.', tone: 'ghost' });
      }
    }
    if (type === 'cargo' && !this.taken.cargoHint) {
      this.taken.cargoHint = true;
      this.emit('banner', { text: 'Heavy cargo ship', sub: 'Slow to turn. Keep the light on her rocks early and steady.', tone: 'info' });
    }
  }

  // Which rocks are lit this frame (beam or lightning), and the player's afterimage.
  lightRocks(dt) {
    const flashLit = this.weather.flash > C.lightning.revealThreshold;
    const beamOn = this.lamp > 0.3 && this.state !== 'dawn';
    for (const r of this.rocks) {
      if (r.surfacing > 0) r.surfacing = Math.max(0, r.surfacing - dt * 0.5);
      const ill = beamOn ? this.beam.illumination(r.x, r.y - r.h * 0.4) : 0;
      r.lit = ill > 0 || flashLit;
      if (r.lit) { r.litTime += dt; r.unlit = 0; } else { r.unlit += dt; if (r.unlit > 0.15) r.litTime = 0; }
      r.glow += ((r.lit ? 1 : 0) - r.glow) * Math.min(1, dt * 10);
      if (flashLit) r.after = 1;
      else r.after = Math.max(0, r.after - dt / C.lightning.afterimageSec);
      // breakers on the rock: big ones when lit so the beam shows spray
      r.sprayIn -= dt;
      if (r.sprayIn <= 0) {
        r.sprayIn = rand(0.6, 1.6) / (0.4 + this.storm);
        this.particles.spray(r.x, r.y - 2, 5 + Math.round(8 * this.storm), 0.6 + this.storm, true, persp(r.y));
      }
    }
    for (const s of this.ships) {
      if (s.type === 'ghost') {
        if (flashLit) s.after = 1; else s.after = Math.max(0, (s.after || 0) - dt / C.lightning.afterimageSec);
      }
    }
  }

  updateFx(dt) {
    this.particles.update(dt);
    for (const tx of this.texts) tx.age += dt;
    this.texts = this.texts.filter((tx) => tx.age < tx.life);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);
    for (const l of this.lifeboats) l.update(dt);
    this.lifeboats = this.lifeboats.filter((l) => !l.dead);
    // bubbles over wrecks, bow spray
    for (const s of this.ships) {
      if (s.state === 'sinking' && Math.random() < 0.5) this.particles.bubbles(s.x, s.y, s.scale);
      if (s.state === 'sail' && s.type !== 'ghost' && Math.random() < dt * (4 + 10 * this.storm)) {
        const fx = s.x + Math.cos(s.heading) * s.spec.length * 0.5 * s.scale;
        this.particles.spray(fx, s.y - s.bob - 2, 2, 0.35 + 0.4 * this.storm, false, s.scale);
      }
    }
    // surf on the headland
    if (Math.random() < dt * (3 + 6 * this.storm)) {
      const pts = [[345, 560], [372, 640], [392, 730], [408, 820]];
      const pnt = pick(pts);
      this.particles.spray(pnt[0] + rand(-10, 10), pnt[1] + rand(-8, 8), 8, 0.8 + this.storm * 0.8, false, persp(pnt[1]));
    }
  }

  handleTaps() {
    const taps = this.input.taps;
    while (taps.length) {
      const tap = taps.shift();
      let best = null, bestD = Infinity;
      for (const b of this.barrels) {
        const by = b.y - waveH(b.x, b.y, this.weather.waveT, this.storm);
        const d = Math.hypot(b.x - tap.x, by - tap.y);
        if (d < C.oil.barrelHitRadius * (0.7 + 0.4 * persp(b.y)) && d < bestD) { best = b; bestD = d; }
      }
      if (best) this.collectBarrel(best);
    }
  }

  collectBarrel(b) {
    b.dead = true;
    const before = this.oil;
    this.oil = Math.min(C.oil.max, this.oil + lerp(C.oil.barrelAmount, C.oil.barrelAmountAtDawn, this.progress));
    this.particles.sparks(b.x, b.y - 6, 30);
    this.texts.push({ x: b.x, y: b.y - 30, text: `+${Math.round(this.oil - before)} oil`, color: 'gold', age: 0, life: 1.4 });
    this.audio.collect();
    this.emit('collect');
    if (this.tutorial && this.tutorial.step === 2) this.advanceTutorial(3);
  }

  sinkShip(ship, rock) {
    ship.state = 'sinking';
    ship.sinkT = 0;
    rock.after = 1;
    const sc = ship.scale;
    this.particles.debris(ship.x, ship.y - 4, sc);
    if (ship.type !== 'ghost') this.particles.flare(ship.x, ship.y - ship.spec.length * 0.35 * sc);
    this.audio.crash();
    const s = this.saveData.settings;
    if (ship.tutorial) {
      this.shake = s.shake ? 0.5 : 0;
      this.redFlash = s.flashes ? 0.5 : 0.2;
      this.texts.push({ x: ship.x, y: ship.y - 50 * sc, text: 'Lost on the rocks', color: 'red', age: 0, life: 2.2 });
      this.emit('hint', { text: 'She never saw that rock. Keep the light ahead of each ship — next time it counts.' });
      this.tutorial.lostShip = true;
      this.advanceTutorial(3);
      return;
    }
    if (this.mods.lifeboats > 0) {
      this.mods.lifeboats--;
      ship.rescued = true;
      this.lifeboats.push(new Lifeboat(395, 720, ship.x, ship.y));
      this.texts.push({ x: ship.x, y: ship.y - 50 * sc, text: 'Lifeboat away', color: 'gold', age: 0, life: 2.4 });
      this.shake = s.shake ? 0.45 : 0;
      this.redFlash = s.flashes ? 0.3 : 0.12;
      this.emit('hud');
      return;
    }
    this.sunk++;
    this.shake = s.shake ? 1 : 0;
    this.redFlash = s.flashes ? 1 : 0.35;
    this.texts.push({ x: ship.x, y: ship.y - 50 * sc, text: 'Lost on the rocks', color: 'red', age: 0, life: 2.2 });
    this.emit('sink', { left: C.rules.maxSinkings - this.sunk });
  }

  saveShip(ship) {
    ship.state = 'saved';
    ship.fadeT = 0;
    if (this.state === 'over') return; // after the final tally, ships just dock
    this.audio.saved();
    this.saved++;
    if (this.saved % C.upgrades.every === 0) { this.upgradesPending++; this.upgradeDelay = 0.6; }
    if (ship.tutorial) this.advanceTutorial(2);
    if (this.state === 'playing') this.barrels.push(new Barrel(C.harbour.entranceX - 30, C.harbour.y + 18));
    this.texts.push({ x: C.harbour.entranceX - 40, y: C.harbour.y - 70, text: 'Safe in harbour', color: 'gold', age: 0, life: 1.8 });
    this.emit('saved', { count: this.saved });
  }

  useFoghorn() {
    if (this.state !== 'playing' || this.mods.foghorns <= 0 || this.upgradeOpen) return;
    this.mods.foghorns--;
    for (const s of this.ships) s.slow = C.upgrades.foghornSec;
    this.rings.push({ x: C.lamp.x, y: C.lamp.y + 120, age: 0, life: 2.2 });
    this.rings.push({ x: C.lamp.x, y: C.lamp.y + 120, age: -0.35, life: 2.2 });
    this.audio.foghorn();
    this.emit('hud');
  }

  // ───────────────────────────── upgrades ─────────────────────────────
  openUpgrade() {
    const keys = Object.keys(UPGRADES);
    const options = [];
    while (options.length < 3) {
      const k = pick(keys);
      if (!options.includes(k)) options.push(k);
    }
    this.upgradeOpen = options;
    this.targetScale = C.upgrades.slowMo;
    this.audio.upgrade();
    this.emit('upgrade', { options });
  }

  chooseUpgrade(key) {
    if (!this.upgradeOpen || !this.upgradeOpen.includes(key)) return;
    const U = C.upgrades;
    this.taken[key] = (this.taken[key] || 0) + 1;
    if (key === 'wide') this.beam.widthMult *= 1 + U.wideBeam;
    if (key === 'frugal') this.mods.burn *= U.oilBurn;
    if (key === 'steady') { this.beam.dampingMult *= U.steadyDamping; this.beam.gustMult *= U.steadyGust; }
    if (key === 'foghorn') this.mods.foghorns += U.foghornCharges;
    if (key === 'lifeboat') this.mods.lifeboats += U.lifeboatCharges;
    this.upgradeOpen = null;
    this.upgradesPending--;
    this.upgradeDelay = 1.2;
    this.targetScale = 1;
    this.audio.click();
    this.emit('upgradeDone', { key });
    this.emit('hud');
  }

  // ───────────────────────────── tutorial ─────────────────────────────
  updateTutorial(dt) {
    const T = this.tutorial;
    T.t += dt;
    const rock = this.rocks.find((r) => r.tutorial);
    if (T.step === 0 && rock && rock.litTime > 0.3 && this.input.active && T.t > 2.5) {
      this.advanceTutorial(1);
    }
    if (T.step === 3) {
      T.t3 = (T.t3 || 0) + dt;
      if (T.t3 > 6.5) this.advanceTutorial(4);
    }
    if (T.t > 40 && T.step < 3) this.advanceTutorial(3);
  }

  advanceTutorial(step) {
    const T = this.tutorial;
    if (!T || T.done || step <= T.step) return;
    T.step = step;
    if (step === 1) this.emit('hint', { text: 'Lit rocks are seen. A ship steers around every rock it can see.' });
    if (step === 2) this.emit('hint', { text: (this.touchUI ? 'Tap' : 'Click') + ' the oil barrel before it drifts away.' });
    if (step === 3) {
      T.t3 = 0;
      if (!T.lostShip) this.emit('hint', { text: 'Hold the beam still to focus it: it reaches further, but burns oil faster.' });
    }
    if (step === 4) {
      T.done = true;
      this.emit('hint', { text: 'Survive until dawn. Lightning lights everything — use it to plan.', fade: 4 });
      this.spawnTimer = Math.min(this.spawnTimer, 1.5);
    }
  }

  // ───────────────────────────── endings ─────────────────────────────
  beginDawn() {
    this.state = 'dawn';
    this.endT = 0;
    this.result = 'dawn';
    for (const s of this.ships) s.safe = true;
    this.pending = [];
    this.emit('hint', { text: '' });
    this.audio.dawn();
    for (const b of this.barrels) b.life = Math.min(b.life, b.age + 1.2);
  }

  lose() {
    this.state = 'lost';
    this.endT = 0;
    this.result = 'lost';
    this.targetScale = 0.35;
    this.lostClock = this.clock;
    for (const s of this.ships) s.safe = true;
    this.emit('hint', { text: '' });
  }

  recordBest() {
    const sd = this.saveData;
    this.newBest = this.saved > sd.best;
    if (this.newBest) { sd.best = this.saved; sd.bestClock = this.result === 'dawn' ? 'dawn' : `${this.clock.time} ${this.clock.ampm}`; }
    sd.nights = (sd.nights || 0) + 1;
    this.emit('save');
  }

  updateDawn(dt, dtReal) {
    this.endT += dtReal;
    this.storm = lerp(stormAt(1), 0.02, smooth(0, 5, this.endT));
    this.dawnMix = lerp(0.3, 1, smooth(0, 6, this.endT));
    this.lamp = Math.max(0, 1 - this.endT / 3);
    this.weather.update(dt, this.storm, this.view, { lightning: false, gusts: false, audio: this.audio, rainMult: 1 - smooth(0, 4, this.endT) });
    if (this.input.active) this.beam.aimAt(this.input.x, this.input.y);
    this.beam.update(dt, 0);
    for (const s of this.ships) s.update(dt, this);
    this.ships = this.ships.filter((s) => s.state !== 'gone');
    for (const b of this.barrels) b.update(dt);
    this.barrels = this.barrels.filter((b) => !b.dead);
    this.lightRocks(dt);
    this.updateFx(dt);
    this.audio.setStorm(this.storm * 0.6, this.t);
    if (this.endT > 4.2 && !this.endShown) { this.endShown = true; this.state = 'over'; this.recordBest(); this.emit('end', this.summary()); }
  }

  updateLost(dt, dtReal) {
    this.endT += dtReal;
    this.weather.update(dt, this.storm, this.view, { lightning: true, gusts: false, audio: this.audio });
    this.lamp = Math.max(0, this.lamp - dtReal * 0.4);
    this.beam.update(dt, this.weather.torque() * 0.4);
    for (const s of this.ships) s.update(dt, this);
    this.ships = this.ships.filter((s) => s.state !== 'gone');
    this.lightRocks(dt);
    this.updateFx(dt);
    if (this.endT > 2.6 && !this.endShown) { this.endShown = true; this.state = 'over'; this.targetScale = 1; this.recordBest(); this.emit('end', this.summary()); }
  }

  updateOver(dt) {
    // keep the world alive behind the end screen
    const calm = this.result === 'dawn';
    if (calm) {
      this.storm = 0.02; this.dawnMix = 1; this.lamp = 0;
    }
    this.weather.update(dt, this.storm, this.view, { lightning: !calm, gusts: false, audio: this.audio, rainMult: calm ? 0 : 1 });
    for (const s of this.ships) s.update(dt, this);
    this.ships = this.ships.filter((s) => s.state !== 'gone');
    for (const b of this.barrels) b.update(dt);
    this.barrels = this.barrels.filter((b) => !b.dead);
    this.lightRocks(dt);
    this.updateFx(dt);
  }

  summary() {
    return {
      result: this.result,
      saved: this.saved,
      sunk: this.sunk,
      best: this.saveData.best,
      newBest: this.newBest,
      clock: this.result === 'lost' ? this.lostClock : null,
    };
  }
}
