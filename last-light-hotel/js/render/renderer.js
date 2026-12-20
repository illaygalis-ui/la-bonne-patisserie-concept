// Main render loop: sky layer, tinted world layer, additive light pass, screen grade.
import { WORLD, SLOTS } from '../data/hotel.js';
import { GUESTS } from '../data/guests.js';
import { Camera } from './camera.js';
import { PALETTES, lerpPalette, drawSky, drawSea } from './sky.js';
import { drawCliff, drawHotel, drawTerrace, drawBeam, TABLE_DISH } from './hotel.js';
import { drawCharacter, drawSleeperInBed } from './characters.js';
import { drawDish } from './props.js';
import { rgba, glow, roundRect, easeInOut, clamp } from './util.js';

const RM = WORLD.room;

export const VIEWS = {
  overview: { x: 330, y: 50, w: 1280, h: 720 },
  night:    { x: 430, y: 80, w: 1170, h: 620 },
  hotel:    { x: 560, y: 120, w: 1020, h: 520 },
  lobby:    { x: 790, y: 330, w: 760, h: 300 },
  terrace:  { x: 520, y: 420, w: 330, h: 210 },
  sunset:   { x: 140, y: 250, w: 760, h: 400 },
  room: (i) => ({ x: RM.x0 + i * RM.w - 60, y: RM.y - 40, w: RM.w + 120, h: RM.h + 90 }),
};

export class Renderer {
  constructor(canvas, getState, scene) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.layer = document.createElement('canvas');
    this.lctx = this.layer.getContext('2d');
    this.getState = getState;
    this.scene = scene;
    this.cam = new Camera();
    this.time = 0;
    this.pal = { ...PALETTES.day };
    this.palFrom = this.pal; this.palTo = PALETTES.day; this.palT = 1; this.palDur = 1;
    this.frameHooks = new Set();
    this.lights = [];
    this.grain = makeGrain();
    this.keepsakeArt = Object.fromEntries(GUESTS.map((g) => [g.keepsake.id, g.keepsake.art]));
    scene.keepsakeArt = this.keepsakeArt;
    scene.drawGuestInRoom = (ctx, room, env) => this.drawGuestInRoom(ctx, room, env);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    const W = window.innerWidth, H = window.innerHeight;
    this.W = W; this.H = H;
    for (const c of [this.canvas, this.layer]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    this.cam.resize(W, H);
  }

  setSky(name, dur = 2.5) {
    const to = PALETTES[name];
    if (!to) return;
    if (dur <= 0) { this.pal = { ...to }; this.palFrom = this.pal; this.palTo = to; this.palT = 1; return; }
    this.palFrom = { ...this.pal }; this.palTo = to; this.palT = 0; this.palDur = dur;
  }

  focus(rect, pads = {}, instant = false, speed) { this.cam.focus(rect, pads, instant, speed); }

  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      this.update(dt);
      this.draw();
      for (const h of this.frameHooks) h(dt, this);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(dt) {
    this.cam.update(dt);
    if (this.palT < 1) {
      this.palT = Math.min(1, this.palT + dt / this.palDur);
      this.pal = lerpPalette(this.palFrom, this.palTo, easeInOut(this.palT));
    }
    const g = this.scene.guest;
    if (g && g.tween) {
      const tw = g.tween;
      tw.e += dt;
      const u = clamp(tw.e / tw.d, 0, 1);
      if (tw.x != null) g.x = tw.fx + (tw.x - tw.fx) * u;
      if (tw.a != null) g.alpha = tw.fa + (tw.a - tw.fa) * u;
      if (tw.x != null) g.walk = (g.walk || 0) + dt * 9;
      if (u >= 1) { g.tween = null; tw.done(); }
    }
    this.scene.sparkles = (this.scene.sparkles || []).filter((s) => (s.age += dt) < s.life);
  }

  // ---------- characters ----------
  guestArt() {
    const g = this.scene.guest;
    return g ? GUESTS.find((x) => x.id === g.id)?.art : null;
  }

  drawGuestInRoom(ctx, room, env) {
    const g = this.scene.guest, art = this.guestArt();
    if (!art || g.alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha = g.alpha;
    const asleep = g.pose === 'sleep';
    if (asleep && art.kind !== 'dragon' && room.items.includes('bed')) drawSleeperInBed(ctx, art, this.time);
    else if (art.kind === 'dragon') drawCharacter(ctx, art, 78, 134, { t: this.time, pose: asleep ? 'sleep' : 'stand', facing: 1, light: env.light });
    else drawCharacter(ctx, art, 56, 134, { t: this.time, pose: asleep ? 'sitsleep' : 'stand', facing: 1, light: env.light });
    ctx.restore();
  }

  drawFreeGuest(ctx, light) {
    const g = this.scene.guest, art = this.guestArt();
    if (!art || g.inRoom != null || g.alpha <= 0.01) return;
    const pose = g.tween && g.tween.x != null ? 'walk' : g.pose;
    drawCharacter(ctx, art, g.x, g.y, { t: this.time, pose: art.kind === 'dragon' && pose === 'walk' ? 'stand' : pose, facing: g.facing, alpha: g.alpha, walkPhase: g.walk || 0, s: g.s || 1, light });
  }

  // ---------- frame ----------
  draw() {
    const { ctx, lctx, dpr, cam, pal: P, time: t } = this;
    const state = this.getState();
    const scene = this.scene;
    const view = cam.view();
    this.lights.length = 0;
    const light = (x, y, r, c, a) => this.lights.push([x, y, r, c, a]);

    // sky & sea (untinted)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    cam.apply(ctx, dpr);
    drawSky(ctx, P, t, view);
    drawSea(ctx, P, t, view);

    // world layer
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, this.layer.width, this.layer.height);
    cam.apply(lctx, dpr);
    drawCliff(lctx, t);
    if (state) {
      drawTerrace(lctx, state, scene, P, t, light);
      drawHotel(lctx, state, scene, P, t, light);
      if (scene.dish) {
        const guest = GUESTS.find((x) => x.id === scene.dish.guest);
        const dish = guest?.dinner.dishes.find((d) => d.id === scene.dish.id);
        if (dish) drawDish(lctx, dish.art, TABLE_DISH.x, TABLE_DISH.y, 24, t);
      }
      this.drawFreeGuest(lctx, light);
    }
    // tint
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-atop';
    lctx.fillStyle = rgba(P.tint.slice(0, 3), P.tint[3]);
    lctx.fillRect(0, 0, this.layer.width, this.layer.height);
    lctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.layer, 0, 0);

    // light pass
    cam.apply(ctx, dpr);
    ctx.globalCompositeOperation = 'lighter';
    const night = P.lights;
    for (const [x, y, r, c, a] of this.lights) glow(ctx, x, y, r, c, a * (0.35 + 0.65 * night));
    drawBeam(ctx, lctx._beam, t);
    ctx.globalCompositeOperation = 'source-over';

    // overlays: highlights & sparkles (crisp, untinted)
    if (state) this.drawOverlays(ctx, state, scene, t);

    // screen grade: vignette + grain
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = ctx.createRadialGradient(this.W / 2, this.H * 0.45, Math.min(this.W, this.H) * 0.35, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.75);
    vg.addColorStop(0, 'rgba(20,10,30,0)'); vg.addColorStop(1, `rgba(20,10,30,${0.32 + 0.12 * night})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalAlpha = 0.07;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(this.grain, 'repeat');
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  drawOverlays(ctx, state, scene, t) {
    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    const outline = (i, color, a, wdt = 3) => {
      const x = RM.x0 + i * RM.w, y = RM.y;
      ctx.save();
      ctx.strokeStyle = rgba(color, a); ctx.lineWidth = wdt;
      ctx.shadowColor = rgba(color, a); ctx.shadowBlur = 12;
      roundRect(ctx, x + 2, y + 2, RM.w - 4, RM.h - 4, 6); ctx.stroke();
      ctx.restore();
    };
    if (scene.mode === 'build' || scene.mode === 'place') {
      for (let i = 0; i < SLOTS.length; i++) {
        if (i === scene.selected) outline(i, '#ffd27a', 0.95, 3.5);
        else if (i === scene.hover) outline(i, '#fff1cf', 0.7, 2.5);
        else if (scene.mode === 'place' && state.rooms[i].built) outline(i, '#ffd27a', 0.25 + 0.25 * pulse, 2);
      }
    }
    for (const s of scene.sparkles || []) {
      const u = s.age / s.life;
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + u * 0.6;
        const r = 8 + u * 30;
        const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r * 0.7;
        ctx.fillStyle = rgba('#ffe7a8', 1 - u);
        ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + 1, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 1, y); ctx.fill();
      }
    }
  }

  // Helpers for DOM overlays.
  roomScreenRect(i) {
    const [x0, y0] = this.cam.toScreen(RM.x0 + i * RM.w, RM.y);
    const [x1, y1] = this.cam.toScreen(RM.x0 + (i + 1) * RM.w, RM.y + RM.h);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}

function makeGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d');
  const img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + Math.random() * 40;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
