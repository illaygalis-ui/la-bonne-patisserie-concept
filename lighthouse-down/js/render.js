// Rendering. The scene is drawn in up to three passes with different palettes:
//   dark  – the storm at night, what you see without the lamp
//   lit   – the same scene in warm lamp-gold, drawn off-screen and masked by the beam cone
//   flash – the cold white world a lightning strike shows
import { CONFIG as C } from './config.js';
import { W, H, HZ, K, clamp, lerp, mix, rgba, rand, smooth, depthAt, persp, waveH, TAU } from './util.js';

const PAL = {
  dark: {
    skyTop: [4, 7, 13], skyMid: [9, 15, 26], skyHz: [24, 36, 54],
    seaFar: [19, 31, 48], seaNear: [5, 10, 18], crest: [118, 148, 186], crestA: 0.22, foam: [170, 192, 220], foamA: 0.2,
    land: [5, 8, 12], landHi: [22, 30, 42], rain: [140, 162, 195], rainA: 0.26,
    hull: [7, 11, 18], house: [13, 18, 27], mast: [20, 27, 38], detail: [16, 22, 32],
  },
  dawn: {
    skyTop: [128, 146, 186], skyMid: [232, 186, 186], skyHz: [252, 216, 164],
    seaFar: [206, 170, 168], seaNear: [56, 66, 96], crest: [255, 236, 214], crestA: 0.5, foam: [255, 244, 236], foamA: 0.5,
    land: [36, 34, 50], landHi: [96, 84, 100], rain: [230, 220, 230], rainA: 0.0,
    hull: [40, 38, 54], house: [70, 64, 80], mast: [50, 46, 62], detail: [60, 56, 72],
  },
  lit: {
    seaFar: [150, 112, 58], seaNear: [104, 72, 36], crest: [255, 228, 166], crestA: 0.9, foam: [255, 246, 224], foamA: 0.9,
    land: [92, 66, 38], landHi: [214, 164, 96], rain: [255, 234, 186], rainA: 0.8,
    hull: [104, 64, 32], hullHi: [232, 172, 92], house: [255, 234, 186], mast: [238, 204, 146], detail: [206, 98, 54],
    rockTop: [255, 214, 142], rockBot: [74, 46, 22],
  },
  flash: {
    skyTop: [150, 168, 198], skyMid: [196, 210, 232], skyHz: [226, 234, 246],
    seaFar: [150, 170, 198], seaNear: [56, 74, 102], crest: [240, 246, 255], crestA: 0.9, foam: [250, 252, 255], foamA: 0.9,
    land: [34, 42, 56], landHi: [150, 166, 190], rain: [235, 242, 255], rainA: 0.55,
    hull: [36, 46, 62], hullHi: [170, 184, 206], house: [214, 224, 240], mast: [190, 200, 218], detail: [124, 70, 70],
    rockTop: [176, 190, 212], rockBot: [44, 54, 72],
  },
};

function blendPal(a, b, t) {
  const out = {};
  for (const k in a) out[k] = Array.isArray(a[k]) ? mix(a[k], b[k] || a[k], t) : lerp(a[k], b[k] ?? a[k], t);
  return out;
}

function makeGlow(color, size = 128, core = [255, 255, 255]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, rgba(core, 1));
  grad.addColorStop(0.12, rgba(color, 0.9));
  grad.addColorStop(0.35, rgba(color, 0.28));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// The headland outline (world coordinates), left part of the screen.
// Harbour landmarks, derived from the harbour config.
const TOWN_X = C.harbour.x + 6;
const UPPER_TIP = C.harbour.entranceX - 29;
const LOWER_TIP = C.harbour.entranceX - 5;

const HEADLAND = [
  [-700, 395], [-120, 392], [-60, 385], [10, 388], [60, 398], [96, 418], [128, 428], [190, 430], [232, 437],
  [262, 452], [290, 478], [312, 506], [334, 548], [348, 588], [362, 632], [372, 676], [384, 722], [398, 770],
  [410, 820], [424, 880], [440, 960], [440, 1300], [-700, 1300],
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lit = document.createElement('canvas');
    this.lctx = this.lit.getContext('2d');
    this.mask = document.createElement('canvas');
    this.mctx = this.mask.getContext('2d');
    this.glow = {
      gold: makeGlow([255, 196, 110], 128, [255, 246, 220]),
      red: makeGlow([255, 50, 40], 64, [255, 220, 200]),
      green: makeGlow([60, 255, 140], 64, [220, 255, 230]),
      white: makeGlow([210, 225, 255], 64),
      warm: makeGlow([255, 170, 80], 64, [255, 230, 180]),
      ghost: makeGlow([150, 255, 220], 64, [230, 255, 245]),
    };
    this.rows = [];
    this.crest = [];
    this.town = this.buildTown();
    this.clouds = null;
    this.resize();
  }

  resize() {
    const dprRaw = Math.min(window.devicePixelRatio || 1, C.render.maxDpr);
    const cssW = window.innerWidth, cssH = window.innerHeight;
    const dpr = Math.min(dprRaw, C.render.maxPixelWidth / cssW);
    this.dpr = dpr;
    const cw = Math.round(cssW * dpr), ch = Math.round(cssH * dpr);
    for (const c of [this.canvas, this.lit]) { c.width = cw; c.height = ch; }
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    const ms = C.render.maskScale;
    this.mask.width = Math.ceil(cw * ms);
    this.mask.height = Math.ceil(ch * ms);
    this.S = Math.min(cw / W, ch / H);
    this.ox = (cw - W * this.S) / 2;
    this.oy = (ch - H * this.S) / 2;
    this.view = { x0: -this.ox / this.S, y0: -this.oy / this.S, x1: (cw - this.ox) / this.S, y1: (ch - this.oy) / this.S };
    this.buildRows();
    this.buildVignette(cw, ch);
    if (!this.clouds) this.buildClouds();
  }

  screenToWorld(cx, cy) {
    return [(cx * this.dpr - this.ox) / this.S, (cy * this.dpr - this.oy) / this.S];
  }
  worldToScreen(x, y) {
    return [(x * this.S + this.ox) / this.dpr, (y * this.S + this.oy) / this.dpr];
  }

  buildRows() {
    const rows = [];
    const N = 28;
    for (let i = 0; i <= N; i++) rows.push(HZ + 1 + Math.pow(i / N, 1.75) * (H - HZ));
    let gap = rows[N] - rows[N - 1];
    while (rows[rows.length - 1] < this.view.y1 + 60) rows.push(rows[rows.length - 1] + (gap *= 1.04));
    this.rows = rows;
    this.xs = [];
    for (let x = this.view.x0 - 24; x <= this.view.x1 + 36; x += 12) this.xs.push(x);
    this.crest = rows.map(() => new Float32Array(this.xs.length));
  }

  buildVignette(cw, ch) {
    const v = document.createElement('canvas');
    v.width = Math.ceil(cw / 4); v.height = Math.ceil(ch / 4);
    const g = v.getContext('2d');
    const grad = g.createRadialGradient(v.width / 2, v.height * 0.55, Math.min(v.width, v.height) * 0.3, v.width / 2, v.height * 0.55, Math.max(v.width, v.height) * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,2,6,0.72)');
    g.fillStyle = grad;
    g.fillRect(0, 0, v.width, v.height);
    this.vignette = v;
  }

  buildClouds() {
    // A tileable band of storm clouds, 2400 world units wide, drawn once in three tints.
    const tw = 2400, top = -420, bottom = HZ + 10, res = 0.42;
    const blobs = [];
    for (let i = 0; i < 260; i++) {
      const y = lerp(top, bottom - 30, Math.pow(Math.random(), 0.8));
      const near = (y - top) / (bottom - top);
      blobs.push({ x: rand(0, tw), y, rx: rand(90, 260) * (1.3 - near * 0.6), ry: rand(30, 90) * (1.2 - near * 0.7), a: rand(0.25, 0.6), shade: Math.random() });
    }
    const make = (base, hi, alphaMul) => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(tw * res); c.height = Math.ceil((bottom - top) * res);
      const g = c.getContext('2d');
      g.scale(res, res);
      g.translate(0, -top);
      for (const b of blobs) {
        for (const dx of [-tw, 0, tw]) {
          const cx = b.x + dx;
          if (cx + b.rx < 0 || cx - b.rx > tw) continue;
          g.save();
          g.translate(cx, b.y);
          g.scale(1, b.ry / b.rx);
          const grad = g.createRadialGradient(0, -b.rx * 0.2, 0, 0, 0, b.rx);
          const col = mix(base, hi, b.shade);
          grad.addColorStop(0, rgba(col, b.a * alphaMul));
          grad.addColorStop(0.6, rgba(col, b.a * 0.5 * alphaMul));
          grad.addColorStop(1, rgba(col, 0));
          g.fillStyle = grad;
          g.beginPath(); g.arc(0, 0, b.rx, 0, TAU); g.fill();
          g.restore();
        }
      }
      return c;
    };
    this.clouds = {
      w: tw, top, bottom,
      dark: make([14, 21, 33], [40, 54, 76], 1),
      flash: make([110, 124, 150], [246, 249, 255], 1),
      dawn: make([196, 150, 168], [255, 222, 196], 0.7),
    };
  }

  buildTown() {
    // A few houses on the harbour hill to the right, with lit windows.
    const houses = [];
    let x = TOWN_X + 6;
    let i = 0;
    while (x < 2400) {
      const w = rand(26, 44);
      const base = 560 - Math.min(90, (x - TOWN_X) * 0.32) + rand(-8, 8);
      const h = rand(26, 46);
      houses.push({ x, w, base, h, roof: rand(10, 18), windows: [[x + w * 0.3, base - h * 0.55], [x + w * 0.7, base - h * 0.55]].filter(() => Math.random() < 0.75), flick: rand(0, 6) });
      x += w + rand(2, 10);
      if (i++ === 3) { houses.push({ x: x + 4, w: 22, base: base - 4, h: 70, roof: 46, windows: [[x + 15, base - 40]], spire: true, flick: 0 }); x += 30; }
    }
    return houses;
  }

  // ───────────────────────────── per frame ─────────────────────────────
  render(g) {
    const ctx = this.ctx;
    const v = this.view;
    const settings = g.saveData.settings;
    const shake = settings.shake ? g.shake * g.shake * C.fx.shake : 0;
    const sx = (Math.random() - 0.5) * 2 * shake, sy = (Math.random() - 0.5) * 2 * shake;
    const tf = [this.S, 0, 0, this.S, this.ox + sx * this.S, this.oy + sy * this.S];
    this.tf = tf;

    const dark = blendPal(PAL.dark, PAL.dawn, g.dawnMix);
    this.prepare(g);

    // ── dark pass ──
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(...tf);
    this.drawSky(ctx, g, 'dark', dark);
    this.drawSeaAndThings(ctx, g, 'dark', dark);
    this.drawLand(ctx, g, 'dark', dark);
    this.drawParticles(ctx, g, 'dark', dark);
    this.drawRain(ctx, g, dark);

    // ── lit pass, masked by the beam ──
    const lampLight = g.lamp * (1 - smooth(0.5, 1, g.dawnMix));
    if (lampLight > 0.02) {
      const l = this.lctx;
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.globalCompositeOperation = 'source-over';
      l.globalAlpha = 1;
      l.clearRect(0, 0, this.lit.width, this.lit.height);
      l.setTransform(...tf);
      this.drawSeaAndThings(l, g, 'lit', PAL.lit);
      this.drawLand(l, g, 'lit', PAL.lit);
      this.drawParticles(l, g, 'lit', PAL.lit);
      this.drawRain(l, g, PAL.lit);
      this.drawMask(g, tf);
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(this.mask, 0, 0, this.lit.width, this.lit.height);
      l.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = clamp(lampLight * (0.86 + 0.22 * g.beam.focus), 0, 1);
      ctx.drawImage(this.lit, 0, 0);
      ctx.globalAlpha = 1;
      ctx.setTransform(...tf);
      this.drawBeamHaze(ctx, g, lampLight);
    }

    // ── lightning ──
    const flash = g.weather.flash;
    if (flash > 0.02) {
      ctx.globalAlpha = clamp(flash, 0, 1) * 0.95;
      this.drawSky(ctx, g, 'flash', PAL.flash);
      this.drawSeaAndThings(ctx, g, 'flash', PAL.flash);
      this.drawLand(ctx, g, 'flash', PAL.flash);
      this.drawParticles(ctx, g, 'flash', PAL.flash);
      this.drawRain(ctx, g, PAL.flash);
      ctx.globalAlpha = 1;
    }
    if (g.weather.bolt && g.weather.flashT < 0.32) this.drawBolt(ctx, g);

    // ── overlays: lights, pickups, effects ──
    this.drawOverlays(ctx, g, lampLight);

    // screen-space effects
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > 0.02) {
      const max = settings.flashes ? C.fx.lightningWhiteout : C.fx.reducedFlashWhiteout;
      ctx.fillStyle = `rgba(232,240,255,${flash * flash * max})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (g.redFlash > 0) {
      const a = g.redFlash;
      ctx.fillStyle = `rgba(255,${(90 + 120 * Math.max(0, a - 0.75) * 4) | 0},60,${a * a * C.fx.sinkFlash * (settings.flashes ? 1 : 0.4)})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (g.state !== 'title' && g.outage > 0) {
      ctx.fillStyle = 'rgba(0,2,6,0.38)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    ctx.globalAlpha = 1 - g.dawnMix * 0.75;
    ctx.drawImage(this.vignette, 0, 0, this.canvas.width, this.canvas.height);
    ctx.globalAlpha = 1;
  }

  // Wave crests computed once per frame and shared by all passes.
  prepare(g) {
    const t = g.weather.waveT, storm = g.storm, xs = this.xs;
    for (let i = 0; i < this.rows.length; i++) {
      const y = this.rows[i], arr = this.crest[i];
      for (let j = 0; j < xs.length; j++) arr[j] = y - waveH(xs[j], y, t, storm);
    }
    // whitecaps on the nearer rows
    const caps = [];
    const thr = 0.93 - 0.2 * storm;
    for (let i = 6; i < this.rows.length; i++) {
      const y = this.rows[i], k = 1 / persp(y);
      let start = -1;
      for (let j = 0; j < xs.length; j++) {
        const on = Math.sin(xs[j] * 0.021 * k + t * 1.9 + i * 1.73) * Math.sin(xs[j] * 0.0071 * k - t * 0.5 + i) > thr;
        if (on && start < 0) start = j;
        if ((!on || j === xs.length - 1) && start >= 0) { if (j - start >= 1) caps.push([i, start, j]); start = -1; }
      }
    }
    this.caps = caps;
    // things on the water, sorted far → near
    const things = [];
    for (const r of g.rocks) things.push(r);
    for (const s of g.ships) things.push(s);
    things.push({ kind: 'mole', y: 572, which: 'upper' }, { kind: 'mole', y: 732, which: 'lower' });
    things.sort((a, b) => a.y - b.y);
    this.things = things;
  }

  drawSky(ctx, g, mode, pal) {
    const v = this.view;
    const grad = ctx.createLinearGradient(0, v.y0, 0, HZ + 4);
    grad.addColorStop(0, rgba(pal.skyTop));
    grad.addColorStop(0.6, rgba(pal.skyMid));
    grad.addColorStop(1, rgba(pal.skyHz));
    ctx.fillStyle = grad;
    ctx.fillRect(v.x0 - 30, v.y0 - 30, v.x1 - v.x0 + 60, HZ + 34 - v.y0);

    if (mode === 'dark' && g.dawnMix > 0.01) {
      // the sun coming up behind the clouds
      const sunX = 1060, a = smooth(0.2, 1, g.dawnMix);
      const sg = ctx.createRadialGradient(sunX, HZ, 0, sunX, HZ, 700);
      sg.addColorStop(0, `rgba(255,236,190,${0.9 * a})`);
      sg.addColorStop(0.15, `rgba(255,206,160,${0.5 * a})`);
      sg.addColorStop(1, 'rgba(255,190,170,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, HZ - v.y0 + 2);
      ctx.fillStyle = `rgba(255,244,214,${a})`;
      ctx.beginPath(); ctx.arc(sunX, HZ + 6, 26, Math.PI, 0); ctx.fill();
    }

    // clouds
    const cl = this.clouds;
    const off = ((g.weather.cloudX % cl.w) + cl.w) % cl.w;
    const drawTex = (tex, alpha) => {
      if (alpha <= 0.01) return;
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * alpha;
      for (let x = -off + Math.floor((v.x0 + off) / cl.w) * cl.w; x < v.x1; x += cl.w) {
        ctx.drawImage(tex, x, cl.top, cl.w, cl.bottom - cl.top);
      }
      ctx.globalAlpha = prev;
    };
    if (mode === 'flash') drawTex(cl.flash, 1);
    else {
      drawTex(cl.dark, (1 - g.dawnMix) * (0.65 + 0.5 * g.storm));
      drawTex(cl.dawn, smooth(0.3, 1, g.dawnMix) * 0.8);
    }

    // horizon haze line
    const hz = ctx.createLinearGradient(0, HZ - 40, 0, HZ + 6);
    hz.addColorStop(0, rgba(pal.skyHz, 0));
    hz.addColorStop(1, rgba(pal.skyHz, mode === 'flash' ? 0.8 : 0.55));
    ctx.fillStyle = hz;
    ctx.fillRect(v.x0 - 30, HZ - 40, v.x1 - v.x0 + 60, 46);
  }

  drawSeaAndThings(ctx, g, mode, pal) {
    const v = this.view, xs = this.xs, rows = this.rows, things = this.things;
    const bottom = v.y1 + 80;
    let ti = 0;
    // base
    ctx.fillStyle = rgba(pal.seaFar);
    ctx.fillRect(v.x0 - 30, HZ, v.x1 - v.x0 + 60, 12);
    const dawnSun = mode === 'dark' ? smooth(0.3, 1, g.dawnMix) : 0;

    for (let i = 0; i < rows.length; i++) {
      const y = rows[i], arr = this.crest[i], d = Math.min(1, depthAt(y));
      const nextY = i + 1 < rows.length ? rows[i + 1] : Infinity;
      const col = mix(pal.seaFar, pal.seaNear, Math.pow(d, 0.7));
      const band = i % 2 ? 1 : 0.9;
      const gap = Math.max(4, (nextY === Infinity ? 40 : nextY - y) * 1.4);
      const grad = ctx.createLinearGradient(0, y - 12 * d, 0, y + gap);
      grad.addColorStop(0, rgba(mix(col, pal.crest, 0.1 + 0.08 * (1 - d))));
      grad.addColorStop(1, rgba(col.map((c) => c * band * 0.86)));
      // fill only down to just past the next row's trough: no full-screen overdraw
      const fillTo = nextY === Infinity ? bottom : nextY + 34;
      ctx.beginPath();
      ctx.moveTo(xs[0], fillTo);
      for (let j = 0; j < xs.length; j++) ctx.lineTo(xs[j], arr[j]);
      ctx.lineTo(xs[xs.length - 1], fillTo);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // crest line — three depth layers: thin far ripples, mid swell, heavy near swell
      const layer = d < 0.18 ? 0 : d < 0.55 ? 1 : 2;
      ctx.beginPath();
      ctx.moveTo(xs[0], arr[0]);
      for (let j = 1; j < xs.length; j++) ctx.lineTo(xs[j], arr[j]);
      ctx.strokeStyle = rgba(pal.crest, pal.crestA * [0.55, 0.8, 1][layer]);
      ctx.lineWidth = [0.6, 1.1, 1.8][layer];
      ctx.stroke();

      if (dawnSun > 0.01) {
        // golden glitter path toward the rising sun
        ctx.strokeStyle = `rgba(255,232,190,${dawnSun * 0.55})`;
        ctx.lineWidth = 1 + 2 * d;
        ctx.beginPath();
        const half = 40 + 240 * d;
        for (let j = 0; j < xs.length; j++) {
          if (Math.abs(xs[j] - 1060) < half && ((j + i) % 3 === 0)) { ctx.moveTo(xs[j], arr[j] + 1); ctx.lineTo(xs[j] + 8, arr[j] + 1); }
        }
        ctx.stroke();
      }

      while (ti < things.length && things[ti].y + 5 < nextY) {
        this.drawThing(ctx, g, things[ti], mode, pal);
        ti++;
      }
    }
    // whitecaps
    if (this.caps.length) {
      ctx.strokeStyle = rgba(pal.foam, pal.foamA * (0.45 + 0.6 * g.storm));
      ctx.lineCap = 'round';
      for (const [i, a, b] of this.caps) {
        const arr = this.crest[i];
        ctx.lineWidth = 1 + 2.4 * depthAt(this.rows[i]);
        ctx.beginPath();
        ctx.moveTo(xs[a], arr[a]);
        for (let j = a + 1; j <= b; j++) ctx.lineTo(xs[j], arr[j]);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    while (ti < things.length) this.drawThing(ctx, g, things[ti++], mode, pal);
  }

  drawThing(ctx, g, t, mode, pal) {
    if (t.kind === 'rock') this.drawRock(ctx, g, t, mode, pal);
    else if (t.kind === 'ship') this.drawShip(ctx, g, t, mode, pal);
    else if (t.kind === 'mole') this.drawMole(ctx, g, t, mode, pal);
  }

  drawRock(ctx, g, r, mode, pal) {
    let vis = 1;
    if (mode === 'dark') {
      vis = r.after * 0.6 + (g.state === 'over' && g.result === 'dawn' ? 1 : 0) + g.dawnMix * 0.8;
      if (vis <= 0.01) return;
      vis = Math.min(1, vis);
    }
    const s = persp(r.y);
    const rise = r.surfacing ? r.h * r.surfacing : 0;
    ctx.save();
    ctx.translate(r.x, r.y + rise);
    // body
    ctx.beginPath();
    ctx.moveTo(r.pts[0][0], r.pts[0][1]);
    for (let i = 1; i < r.pts.length; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
    ctx.lineTo(r.r * 0.95, 4 * s);
    ctx.lineTo(-r.r * 0.95, 4 * s);
    ctx.closePath();
    if (mode === 'dark') {
      const dawnLook = g.dawnMix > 0.3;
      ctx.fillStyle = dawnLook ? rgba(pal.land, vis) : `rgba(18,28,44,${vis * 0.85})`;
      ctx.fill();
      if (!dawnLook) {
        ctx.strokeStyle = `rgba(150,185,225,${vis * 0.7})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    } else {
      const grad = ctx.createLinearGradient(0, -r.h, 0, 4 * s);
      grad.addColorStop(0, rgba(pal.rockTop));
      grad.addColorStop(1, rgba(pal.rockBot));
      ctx.fillStyle = grad;
      ctx.fill();
      // facets
      ctx.strokeStyle = rgba(pal.rockBot, 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 2; i < r.pts.length - 1; i += 2) {
        ctx.moveTo(r.pts[i][0], r.pts[i][1]);
        ctx.lineTo(r.pts[i][0] * 0.7 + (i % 4 ? 3 : -3) * s, 2 * s);
      }
      ctx.stroke();
      // top highlight (light comes from the lamp, on the left)
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length / 2 + 1; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.strokeStyle = rgba(mode === 'lit' ? [255, 240, 200] : [240, 246, 255], 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // foam collar
    const foamA = mode === 'dark' ? vis * 0.35 : 0.85;
    const pulse = 0.85 + 0.15 * Math.sin(g.t * 2.2 + r.phase);
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, r.r * 1.25 * pulse, r.r * 0.2 + 2, 0, 0, TAU);
    ctx.strokeStyle = rgba(pal.foam, foamA);
    ctx.lineWidth = 1.2 + 1.6 * s;
    ctx.stroke();
    ctx.restore();
  }

  drawMole(ctx, g, m, mode, pal) {
    // stone breakwaters guarding the harbour mouth
    const v = this.view;
    const right = Math.max(v.x1, W) + 40;
    const land = mode === 'dark' ? pal.land : pal.land;
    const top = m.which === 'upper' ? 562 : 720;
    const tipX = m.which === 'upper' ? UPPER_TIP : LOWER_TIP;
    const th = m.which === 'upper' ? 15 : 22;
    ctx.beginPath();
    ctx.moveTo(right, top - 2);
    ctx.lineTo(tipX + 8, top);
    ctx.quadraticCurveTo(tipX - 4, top + 2, tipX - 2, top + th);
    ctx.lineTo(right, top + th + 4);
    ctx.closePath();
    ctx.fillStyle = rgba(mode === 'dark' ? mix(land, [20, 28, 40], 0.5) : land);
    ctx.fill();
    ctx.strokeStyle = rgba(pal.landHi, mode === 'dark' ? 0.4 : 0.8);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tipX + 8, top); ctx.lineTo(right, top - 2); ctx.stroke();
    // stone joints
    ctx.strokeStyle = rgba(pal.landHi, mode === 'dark' ? 0.12 : 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = tipX + 22; x < right; x += 22) { ctx.moveTo(x, top); ctx.lineTo(x - 2, top + th); }
    ctx.stroke();
    // beacon post
    ctx.fillStyle = rgba(mode === 'flash' ? [210, 220, 235] : mode === 'lit' ? [240, 220, 180] : [30, 38, 50]);
    ctx.fillRect(tipX + 6, top - 24, 5, 24);
    // surf
    ctx.strokeStyle = rgba(pal.foam, mode === 'dark' ? 0.25 : 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(tipX + 4, top + th, 16 + Math.sin(g.t * 2) * 3, 3, 0, 0, TAU);
    ctx.stroke();
  }

  drawShip(ctx, g, s, mode, pal) {
    const ghost = s.type === 'ghost';
    let vis = s.alpha;
    if (s.state === 'saved') vis *= clamp(1 - s.fadeT / 1.4, 0, 1);
    if (s.state === 'sinking') vis *= 1 - smooth(1.6, 3.6, s.sinkT);
    if (ghost) {
      if (mode === 'lit') return;
      if (mode === 'dark') vis *= (s.after || 0) * 0.45;
    }
    if (vis <= 0.01) return;

    const sc = s.scale;
    const dir = Math.cos(s.heading) >= 0 ? 1 : -1;
    let rot = s.tilt;
    let y = s.y - s.bob * 0.9;
    if (s.state === 'sinking') {
      rot += -dir * Math.min(0.6, s.sinkT * 0.4);
      y += Math.pow(s.sinkT, 1.5) * 7 * sc;
    }

    // wake first (on the water, in world space)
    if (!ghost || mode === 'flash') this.drawWake(ctx, s, mode, pal, vis);

    ctx.save();
    ctx.translate(s.x, y);
    ctx.rotate(rot);
    ctx.scale(dir * sc, sc);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * vis;

    let P;
    if (ghost) {
      const c = mode === 'flash' ? [196, 226, 218] : [120, 170, 160];
      P = { hull: c.map((x) => x * 0.55), hullHi: c, house: c, mast: c, detail: c, sail: c };
      if (mode === 'dark') P = { hull: [40, 60, 60], hullHi: [130, 190, 180], house: [70, 100, 96], mast: [100, 150, 140], detail: [70, 100, 96], sail: [90, 130, 124] };
    } else if (mode === 'dark') {
      P = { hull: pal.hull, hullHi: pal.hull, house: pal.house, mast: pal.mast, detail: pal.detail, sail: pal.house };
    } else {
      P = { hull: pal.hull, hullHi: pal.hullHi, house: pal.house, mast: pal.mast, detail: pal.detail, sail: pal.house };
    }
    const lanterns = [];
    const windows = [];
    const L = s.spec.length;

    const hull = (hb, bowRise, sternRise) => {
      ctx.beginPath();
      ctx.moveTo(-L * 0.5, -hb - sternRise);
      ctx.lineTo(L * 0.34, -hb);
      ctx.quadraticCurveTo(L * 0.47, -hb - bowRise * 0.3, L * 0.54, -hb - bowRise);
      ctx.quadraticCurveTo(L * 0.47, hb * 0.2, L * 0.36, hb * 0.6);
      ctx.lineTo(-L * 0.42, hb * 0.6);
      ctx.quadraticCurveTo(-L * 0.5, hb * 0.2, -L * 0.52, -hb - sternRise);
      ctx.closePath();
      ctx.fillStyle = rgba(P.hull);
      ctx.fill();
      if (mode !== 'dark' || ghost) {
        ctx.beginPath();
        ctx.moveTo(-L * 0.5, -hb - sternRise);
        ctx.lineTo(L * 0.34, -hb);
        ctx.quadraticCurveTo(L * 0.47, -hb - bowRise * 0.3, L * 0.54, -hb - bowRise);
        ctx.strokeStyle = rgba(P.hullHi);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    };
    const box = (x, y0, w, h, col) => { ctx.fillStyle = rgba(col); ctx.fillRect(x, y0 - h, w, h); };
    const mast = (x, y0, h) => {
      ctx.strokeStyle = rgba(P.mast); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 - h); ctx.stroke();
    };

    if (s.type === 'sloop') {
      hull(7, 6, 2);
      box(-16, -7, 30, 9, P.house);
      box(-6, -16, 14, 7, P.house);
      ctx.save(); ctx.translate(-22, -7); ctx.rotate(-0.12); box(0, 0, 7, 20, P.detail); ctx.restore();
      mast(22, -7, 36);
      ctx.strokeStyle = rgba(P.mast, 0.7); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(22, -43); ctx.lineTo(L * 0.52, -12); ctx.moveTo(22, -43); ctx.lineTo(-30, -9); ctx.stroke();
      lanterns.push([22, -44, 'red'], [-36, -12, 'red']);
      windows.push([-12, -11], [-6, -11], [0, -11], [6, -11], [0, -19]);
    } else if (s.type === 'cargo') {
      hull(10, 8, 4);
      const cols = mode === 'lit' ? [[196, 122, 62], [150, 92, 50], [226, 176, 94]] : mode === 'flash' ? [[110, 124, 146], [150, 162, 182], [90, 100, 120]] : [P.house, P.detail, P.house];
      for (let i = 0; i < 6; i++) box(-24 + i * 13, -10, 12, 8 + (i % 3) * 3, cols[i % 3]);
      box(-62, -10, 26, 22, P.house);
      box(-58, -32, 18, 7, P.house);
      ctx.save(); ctx.translate(-56, -39); ctx.rotate(-0.1); box(0, 0, 9, 15, P.detail); ctx.restore();
      mast(-10, -10, 46); mast(46, -10, 42);
      ctx.strokeStyle = rgba(P.mast, 0.7); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-10, -50); ctx.lineTo(20, -18); ctx.moveTo(46, -46); ctx.lineTo(60, -16); ctx.moveTo(-10, -56); ctx.lineTo(46, -52); ctx.stroke();
      lanterns.push([-10, -57, 'red'], [46, -53, 'red'], [-66, -16, 'red']);
      windows.push([-58, -24], [-52, -24], [-46, -24], [-40, -24], [-52, -36], [-46, -36]);
    } else if (s.type === 'fishing') {
      hull(6, 9, 1);
      box(2, -6, 12, 12, P.house);
      mast(-12, -6, 26);
      ctx.strokeStyle = rgba(P.mast, 0.8); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-12, -28); ctx.lineTo(-30, -6); ctx.moveTo(-12, -24); ctx.lineTo(10, -30); ctx.stroke();
      lanterns.push([-12, -33, 'red']);
      windows.push([7, -13]);
    } else if (s.type === 'ghost') {
      // an old three-master with a high stern and torn sails
      ctx.beginPath();
      ctx.moveTo(-L * 0.52, -24);
      ctx.lineTo(-L * 0.3, -22);
      ctx.lineTo(-L * 0.28, -12);
      ctx.lineTo(L * 0.36, -9);
      ctx.quadraticCurveTo(L * 0.5, -12, L * 0.56, -20);
      ctx.quadraticCurveTo(L * 0.46, 2, L * 0.34, 6);
      ctx.lineTo(-L * 0.42, 6);
      ctx.closePath();
      ctx.fillStyle = rgba(P.hull, 0.9); ctx.fill();
      ctx.strokeStyle = rgba(P.hullHi, 0.9); ctx.lineWidth = 1.4; ctx.stroke();
      for (const [mx, mh] of [[-30, 58], [6, 70], [36, 52]]) {
        mast(mx, -10, mh);
        for (let k = 0; k < 2; k++) {
          const top = -10 - mh + 6 + k * mh * 0.42, bot = top + mh * 0.34;
          ctx.beginPath();
          ctx.moveTo(mx - 14, top); ctx.lineTo(mx + 14, top);
          ctx.lineTo(mx + 12, bot);
          for (let q = 0; q < 5; q++) ctx.lineTo(mx + 12 - q * 6, bot - (q % 2 ? 5 : 0) + Math.sin(g.t * 3 + q + mx) * 1.5);
          ctx.closePath();
          ctx.fillStyle = rgba(P.sail, mode === 'flash' ? 0.75 : 0.5);
          ctx.fill();
        }
      }
      ctx.strokeStyle = rgba(P.mast, 0.6); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-30, -68); ctx.lineTo(L * 0.56, -20); ctx.moveTo(-30, -68); ctx.lineTo(-L * 0.52, -24); ctx.stroke();
    }

    // warm cabin windows: visible in the dark
    if (!ghost && mode === 'dark' && s.state === 'sail') {
      ctx.fillStyle = 'rgba(255,196,110,0.85)';
      for (const [wx, wy] of windows) ctx.fillRect(wx - 1.2, wy - 1.2, 2.4, 2.4);
    } else if (!ghost && mode === 'lit') {
      ctx.fillStyle = 'rgba(120,70,30,0.8)';
      for (const [wx, wy] of windows) ctx.fillRect(wx - 1.2, wy - 1.2, 2.4, 2.4);
    }

    // waterline foam
    ctx.beginPath();
    ctx.ellipse(0, 1, L * 0.5, 3, 0, 0, TAU);
    ctx.fillStyle = rgba(pal.foam, mode === 'dark' ? 0.12 : 0.55);
    ctx.fill();

    ctx.globalAlpha = prevA;
    ctx.restore();

    if (mode === 'dark') {
      // remember lantern positions (world coordinates) for the glow overlay
      const cos = Math.cos(rot), sin = Math.sin(rot);
      s.lanterns = lanterns.map(([lx, ly, c]) => {
        const px = lx * dir * sc, py = ly * sc;
        return [s.x + px * cos - py * sin, y + px * sin + py * cos, c];
      });
      s.drawY = y;
      s.lanternVis = vis;
    }
  }

  drawWake(ctx, s, mode, pal, vis) {
    const tr = s.trail;
    if (tr.length < 2) return;
    const a0 = mode === 'dark' ? 0.16 : mode === 'lit' ? 0.75 : 0.6;
    const col = pal.foam;
    for (let bucket = 0; bucket < 4; bucket++) {
      ctx.beginPath();
      for (let i = 0; i < tr.length; i++) {
        const p = tr[i];
        const b = Math.min(3, Math.floor(p.age / 0.6));
        if (b !== bucket) continue;
        const rx = (3 + p.age * 9) * p.s, ry = rx * 0.22;
        ctx.moveTo(p.x + rx, p.y);
        ctx.ellipse(p.x, p.y, rx, ry, 0, 0, TAU);
      }
      ctx.fillStyle = rgba(col, a0 * vis * (1 - bucket * 0.24));
      ctx.fill();
    }
  }

  drawLand(ctx, g, mode, pal) {
    const v = this.view;
    // ── headland ──
    ctx.beginPath();
    ctx.moveTo(HEADLAND[0][0], HEADLAND[0][1]);
    for (const [x, y] of HEADLAND) ctx.lineTo(x, y);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, 380, 0, 900);
    lg.addColorStop(0, rgba(mix(pal.land, pal.landHi, mode === 'dark' ? 0.25 : 0.35)));
    lg.addColorStop(1, rgba(pal.land));
    ctx.fillStyle = lg;
    ctx.fill();
    // cliff strata
    ctx.strokeStyle = rgba(pal.landHi, mode === 'dark' ? 0.18 : 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const y = 470 + i * 48;
      ctx.moveTo(-200, y + 8);
      ctx.quadraticCurveTo(120, y - 10, 290 + i * 14, y + 4);
    }
    ctx.stroke();
    // rim light from the stormy sky
    ctx.beginPath();
    for (let i = 0; i < 18; i++) i === 0 ? ctx.moveTo(HEADLAND[i][0], HEADLAND[i][1]) : ctx.lineTo(HEADLAND[i][0], HEADLAND[i][1]);
    ctx.strokeStyle = rgba(pal.landHi, mode === 'dark' ? 0.55 : 0.9);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // ── keeper's cottage ──
    ctx.fillStyle = rgba(mode === 'dark' ? mix(pal.land, pal.landHi, 0.2) : mode === 'lit' ? [150, 110, 70] : [150, 162, 182]);
    ctx.fillRect(6, 352, 64, 38);
    ctx.beginPath(); ctx.moveTo(0, 354); ctx.lineTo(38, 326); ctx.lineTo(76, 354); ctx.closePath();
    ctx.fillStyle = rgba(mode === 'dark' ? pal.land : mode === 'lit' ? [110, 60, 40] : [80, 70, 80]); ctx.fill();
    ctx.fillRect(48, 322, 8, 18);
    ctx.fillStyle = mode === 'flash' ? 'rgba(255,240,200,0.9)' : 'rgba(255,190,100,0.95)';
    ctx.fillRect(18, 364, 10, 12); ctx.fillRect(44, 364, 10, 12);

    // ── lighthouse tower ──
    const bx = C.lamp.x;
    const baseY = 432, topY = 236, bw = 30, tw = 19;
    const stripes = 5;
    for (let i = 0; i < stripes; i++) {
      const y0 = baseY - (i / stripes) * (baseY - topY), y1 = baseY - ((i + 1) / stripes) * (baseY - topY);
      const w0 = lerp(bw, tw, i / stripes), w1 = lerp(bw, tw, (i + 1) / stripes);
      let col;
      const red = i % 2 === 1;
      if (mode === 'dark') col = red ? [40, 14, 16] : [30, 36, 46];
      else if (mode === 'lit') col = red ? [190, 70, 40] : [255, 236, 200];
      else col = red ? [170, 60, 64] : [236, 240, 248];
      if (mode === 'dark' && g.dawnMix > 0) col = mix(col, red ? [120, 50, 60] : [150, 140, 160], g.dawnMix);
      ctx.beginPath();
      ctx.moveTo(bx - w0, y0); ctx.lineTo(bx + w0, y0); ctx.lineTo(bx + w1, y1); ctx.lineTo(bx - w1, y1); ctx.closePath();
      ctx.fillStyle = rgba(col);
      ctx.fill();
    }
    // shading: right side darker
    ctx.beginPath();
    ctx.moveTo(bx + 4, baseY); ctx.lineTo(bx + bw, baseY); ctx.lineTo(bx + tw, topY); ctx.lineTo(bx + 3, topY); ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    // door + window
    ctx.fillStyle = rgba(mode === 'dark' ? [10, 12, 16] : [60, 40, 30]);
    ctx.fillRect(bx - 6, baseY - 22, 12, 22);
    ctx.fillStyle = 'rgba(255,190,100,0.8)';
    ctx.fillRect(bx - 3, 330, 6, 9);
    // gallery
    ctx.fillStyle = rgba(mode === 'dark' ? [14, 16, 22] : mode === 'lit' ? [60, 40, 26] : [40, 46, 60]);
    ctx.fillRect(bx - 27, topY - 4, 54, 6);
    ctx.strokeStyle = rgba(mode === 'dark' ? [30, 34, 44] : [120, 120, 130]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 26, topY - 16); ctx.lineTo(bx + 26, topY - 16);
    for (let x = -24; x <= 24; x += 6) { ctx.moveTo(bx + x, topY - 16); ctx.lineTo(bx + x, topY - 4); }
    ctx.stroke();
    // lantern room
    const lampOn = g.lamp;
    ctx.fillStyle = mode === 'dark' ? `rgba(${(40 + 215 * lampOn) | 0},${(40 + 170 * lampOn) | 0},${(40 + 80 * lampOn) | 0},1)` : 'rgba(255,240,200,1)';
    ctx.fillRect(bx - 15, topY - 44, 30, 40);
    ctx.strokeStyle = rgba([20, 22, 28]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -15; x <= 15; x += 10) { ctx.moveTo(bx + x, topY - 44); ctx.lineTo(bx + x, topY - 4); }
    ctx.stroke();
    // roof
    ctx.beginPath();
    ctx.moveTo(bx - 20, topY - 44); ctx.quadraticCurveTo(bx, topY - 74, bx + 20, topY - 44); ctx.closePath();
    ctx.fillStyle = rgba(mode === 'dark' ? [12, 14, 20] : mode === 'flash' ? [60, 66, 80] : [80, 40, 30]);
    ctx.fill();
    ctx.fillRect(bx - 1.5, topY - 84, 3, 18);

    // ── harbour town on the right ──
    const right = Math.max(v.x1, W) + 40;
    ctx.beginPath();
    ctx.moveTo(TOWN_X, 1300);
    ctx.lineTo(TOWN_X, 600);
    ctx.lineTo(TOWN_X + 6, 560);
    for (const h of this.town) ctx.lineTo(h.x + h.w, h.base + 4);
    ctx.lineTo(right, 470);
    ctx.lineTo(right, 1300);
    ctx.closePath();
    ctx.fillStyle = rgba(pal.land);
    ctx.fill();
    for (const h of this.town) {
      if (h.x > right) break;
      ctx.fillStyle = rgba(mode === 'dark' ? mix(pal.land, pal.landHi, 0.3) : mode === 'lit' ? [120, 90, 60] : [120, 132, 154]);
      ctx.fillRect(h.x, h.base - h.h, h.w, h.h + 6);
      ctx.beginPath();
      ctx.moveTo(h.x - 3, h.base - h.h);
      if (h.spire) { ctx.lineTo(h.x + h.w / 2, h.base - h.h - h.roof); }
      else ctx.lineTo(h.x + h.w / 2, h.base - h.h - h.roof);
      ctx.lineTo(h.x + h.w + 3, h.base - h.h);
      ctx.closePath();
      ctx.fillStyle = rgba(mode === 'dark' ? pal.land : mode === 'flash' ? [70, 76, 94] : [90, 54, 36]);
      ctx.fill();
    }
    // quay edge
    ctx.fillStyle = rgba(pal.landHi, mode === 'dark' ? 0.35 : 0.7);
    ctx.fillRect(TOWN_X, 600, 3, 700);
  }

  drawParticles(ctx, g, mode, pal) {
    const L = g.particles.list;
    if (!L.length) return;
    ctx.fillStyle = rgba(pal.foam, mode === 'dark' ? 0.3 : 0.9);
    ctx.beginPath();
    for (const p of L) {
      if (p.type !== 'spray') continue;
      if (p.hidden && mode === 'dark') continue;
      const r = p.size * (1 - p.age / p.life * 0.5);
      ctx.moveTo(p.x + r, p.y);
      ctx.arc(p.x, p.y, r, 0, TAU);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = rgba(pal.foam, mode === 'dark' ? 0.12 : 0.5);
    for (const p of L) {
      if (p.type !== 'splash' && p.type !== 'bubble') continue;
      const r = p.size * (0.5 + p.age / p.life);
      ctx.moveTo(p.x + r, p.y);
      ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = rgba(mode === 'dark' ? [20, 24, 30] : mode === 'lit' ? [150, 96, 50] : [70, 80, 96]);
    for (const p of L) {
      if (p.type !== 'debris') continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
      ctx.restore();
    }
  }

  drawRain(ctx, g, pal) {
    const rain = g.weather.rain;
    if (!rain.length || pal.rainA <= 0) return;
    const slant = g.weather.rainSlant || -0.3;
    ctx.lineCap = 'round';
    for (const [lo, hi, wm] of [[0, 1.1, 1], [1.1, 9, 1.5]]) {
      ctx.beginPath();
      for (const d of rain) {
        if (d.w < lo || d.w >= hi) continue;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - slant * d.len, d.y - d.len);
      }
      ctx.strokeStyle = rgba(pal.rain, pal.rainA * (wm > 1 ? 1 : 0.7));
      ctx.lineWidth = wm;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  conePath(ctx, a, hw, range) {
    const lx = C.lamp.x, ly = C.lamp.y;
    const px = -Math.sin(a), py = Math.cos(a);
    ctx.beginPath();
    ctx.moveTo(lx + px * 9, ly + py * 9);
    ctx.arc(lx, ly, range, a + hw, a - hw, true);
    ctx.lineTo(lx - px * 9, ly - py * 9);
    ctx.closePath();
  }

  drawMask(g, tf) {
    const m = this.mctx, ms = C.render.maskScale;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, this.mask.width, this.mask.height);
    m.setTransform(tf[0] * ms, 0, 0, tf[3] * ms, tf[4] * ms, tf[5] * ms);
    const b = g.beam, a = b.angle, hw = b.halfWidth, range = b.range;
    const lx = C.lamp.x, ly = C.lamp.y;
    // one soft cone: blurred at quarter resolution, it fades both sideways and with distance
    m.filter = `blur(${Math.max(2, Math.round(this.S * ms * 16))}px)`;
    for (const [wm, alpha] of [[1.18, 0.55], [0.8, 0.45]]) {
      const grad = m.createRadialGradient(lx, ly, 0, lx, ly, range);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.05, `rgba(0,0,0,${alpha})`);
      grad.addColorStop(0.5, `rgba(0,0,0,${alpha})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      this.conePath(m, a, hw * wm, range);
      m.fillStyle = grad;
      m.fill();
    }
    m.filter = 'none';
  }

  drawBeamHaze(ctx, g, light) {
    const b = g.beam, lx = C.lamp.x, ly = C.lamp.y;
    const f = b.focus;
    ctx.globalCompositeOperation = 'lighter';
    for (const [wm, a] of [[1.25, 0.07], [0.8, 0.09], [0.35, 0.1 + 0.12 * f]]) {
      const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, b.range);
      grad.addColorStop(0, `rgba(255,226,160,${a * 2.2 * light})`);
      grad.addColorStop(0.12, `rgba(255,214,140,${a * light * (1 + f)})`);
      grad.addColorStop(0.7, `rgba(255,200,120,${a * 0.35 * light})`);
      grad.addColorStop(1, 'rgba(255,200,120,0)');
      this.conePath(ctx, b.angle, b.halfWidth * wm, b.range);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawBolt(ctx, g) {
    const bolt = g.weather.bolt;
    const a = clamp(g.weather.flash * 1.2, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const [w, al] of [[9, 0.12], [4, 0.35], [1.6, 1]]) {
      ctx.strokeStyle = `rgba(220,232,255,${al * a})`;
      ctx.lineWidth = w;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      for (const br of bolt.branches) br.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawOverlays(ctx, g, lampLight) {
    const gl = this.glow;
    const t = g.t;
    ctx.globalCompositeOperation = 'lighter';
    const sprite = (img, x, y, size, alpha) => {
      if (alpha <= 0.01) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    };
    // the lamp itself
    if (lampLight > 0.02) {
      sprite(gl.gold, C.lamp.x, C.lamp.y, 260 + 60 * g.beam.focus, lampLight * 0.9);
      sprite(gl.gold, C.lamp.x, C.lamp.y, 70, lampLight);
    }
    // harbour beacons
    const night = 1 - g.dawnMix * 0.8;
    sprite(gl.green, UPPER_TIP + 8, 536, 46, night * (0.75 + 0.25 * Math.sin(t * 3)));
    sprite(gl.red, LOWER_TIP + 8, 692, 46, night * (0.75 + 0.25 * Math.sin(t * 3 + 1.5)));
    // town windows
    for (const h of this.town) for (const [wx, wy] of h.windows) {
      sprite(gl.warm, wx, wy, 18, night * (0.7 + 0.2 * Math.sin(t * 0.7 + h.flick)));
    }
    sprite(gl.warm, 23, 370, 26, night * 0.8);
    sprite(gl.warm, 49, 370, 26, night * 0.8);
    // ship lanterns
    for (const s of g.ships) {
      if (s.type === 'ghost') {
        if (s.lanterns && g.weather.flash > 0.2) for (const [x, y] of s.lanterns) sprite(gl.ghost, x, y, 30, g.weather.flash);
        continue;
      }
      const vis = (s.lanternVis ?? 1) * (s.state === 'sinking' ? Math.max(0, 1 - s.sinkT / 1.2) : 1);
      if (!s.lanterns) continue;
      for (const [x, y] of s.lanterns) {
        const sz = 14 + 22 * s.scale;
        sprite(gl.red, x, y, sz * (0.9 + 0.1 * Math.sin(t * 9 + s.phase)), vis * 0.95);
      }
    }
    // collect sparks + distress flares
    for (const p of g.particles.list) {
      if (p.type === 'spark') sprite(p.red ? gl.red : gl.gold, p.x, p.y, p.size * 7, (1 - p.age / p.life));
      if (p.type === 'flare') {
        const a = 1 - p.age / p.life;
        sprite(gl.red, p.x, p.y, 120, a * 0.9);
        sprite(gl.red, p.x, p.y, 22, a);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // oil barrels (always visible: a gold halo marks them)
    for (const b of g.barrels) this.drawBarrel(ctx, g, b);
    // lifeboats
    for (const lb of g.lifeboats) this.drawLifeboat(ctx, g, lb);
    // foghorn rings
    for (const r of g.rings) {
      if (r.age < 0) continue;
      const k = r.age / r.life;
      ctx.strokeStyle = `rgba(220,230,255,${(1 - k) * 0.5})`;
      ctx.lineWidth = 3 * (1 - k) + 0.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 60 + k * 1500, (60 + k * 1500) * 0.32, 0, -0.6, 1.2);
      ctx.stroke();
    }
    // gust warning arrow
    const gust = g.weather.gust;
    if (gust && g.state === 'playing' && (gust.phase === 'warn' || gust.t < 0.15)) this.drawGustArrow(ctx, g, gust);
    // floating texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const tx of g.texts) {
      const k = tx.age / tx.life;
      const a = Math.min(1, (1 - k) * 2.2) * Math.min(1, tx.age * 6);
      ctx.font = `600 ${tx.color === 'red' ? 20 : 18}px "Barlow Semi Condensed", sans-serif`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
      const y = tx.y - k * 26;
      ctx.fillStyle = `rgba(0,0,0,${a * 0.6})`;
      ctx.fillText(tx.text.toUpperCase(), tx.x + 1, y + 1.5);
      ctx.fillStyle = tx.color === 'red' ? `rgba(255,120,100,${a})` : `rgba(255,214,140,${a})`;
      ctx.fillText(tx.text.toUpperCase(), tx.x, y);
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  drawBarrel(ctx, g, b) {
    const s = persp(b.y);
    const y = b.y - waveH(b.x, b.y, g.weather.waveT, g.storm);
    const fade = Math.min(1, b.age * 3) * Math.min(1, (b.life - b.age) / 1.2);
    const rot = Math.sin(g.t * 2 + b.phase) * 0.25;
    // halo ring
    const pulse = (g.t * 1.4 + b.phase) % 1;
    ctx.strokeStyle = `rgba(255,206,120,${(1 - pulse) * 0.8 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.x, y - 4 * s, (16 + pulse * 26) * s, (16 + pulse * 26) * s * 0.6, 0, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * fade;
    ctx.drawImage(this.glow.gold, b.x - 40 * s, y - 44 * s, 80 * s, 80 * s);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(b.x, y - 4 * s);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.globalAlpha = fade;
    // cask
    ctx.beginPath();
    ctx.moveTo(-13, -8); ctx.quadraticCurveTo(0, -12, 13, -8); ctx.quadraticCurveTo(16, 0, 13, 8); ctx.quadraticCurveTo(0, 12, -13, 8); ctx.quadraticCurveTo(-16, 0, -13, -8);
    ctx.fillStyle = '#9c6a34';
    ctx.fill();
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#e8b768';
    ctx.fillRect(-13, -5, 26, 2);
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(-7, -10, 2.4, 20); ctx.fillRect(5, -10, 2.4, 20);
    ctx.fillStyle = 'rgba(255,230,170,0.9)';
    ctx.fillRect(-11, -8, 18, 1.4);
    ctx.globalAlpha = 1;
    ctx.restore();
    // a bit of foam
    ctx.fillStyle = `rgba(230,240,255,${0.35 * fade})`;
    ctx.beginPath(); ctx.ellipse(b.x, y + 4 * s, 18 * s, 3 * s, 0, 0, TAU); ctx.fill();
  }

  drawLifeboat(ctx, g, lb) {
    const [x, y, out] = lb.pos;
    const s = persp(y);
    const wy = y - waveH(x, y, g.weather.waveT, g.storm);
    ctx.save();
    ctx.translate(x, wy);
    ctx.scale(s, s);
    ctx.fillStyle = '#e9e2d2';
    ctx.beginPath(); ctx.moveTo(-16, -5); ctx.lineTo(16, -6); ctx.quadraticCurveTo(12, 4, 0, 4); ctx.quadraticCurveTo(-12, 4, -16, -5); ctx.fill();
    ctx.fillStyle = '#c8372d';
    ctx.fillRect(-15, -6, 30, 2);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.glow.white, x - 14, wy - 22 * s - 14, 28, 28);
    ctx.globalCompositeOperation = 'source-over';
    void out;
  }

  drawGustArrow(ctx, g, gust) {
    const b = g.beam;
    const d = 250;
    const cx = C.lamp.x + Math.cos(b.angle) * d, cy = C.lamp.y + Math.sin(b.angle) * d;
    const nx = -Math.sin(b.angle) * gust.dir, ny = Math.cos(b.angle) * gust.dir;
    const k = gust.phase === 'warn' ? gust.t / C.gust.warnSec : 1;
    const ang = Math.atan2(ny, nx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    for (let i = 0; i < 3; i++) {
      const off = -18 + i * 14 + k * 10;
      const a = (0.35 + 0.65 * Math.sin(Math.PI * clamp(k * 1.4 - i * 0.18, 0, 1))) * 0.95;
      ctx.strokeStyle = `rgba(255,244,222,${a})`;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(off - 7, -11); ctx.lineTo(off + 3, 0); ctx.lineTo(off - 7, 11);
      ctx.stroke();
    }
    ctx.restore();
  }
}
