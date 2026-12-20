// The cliff, the hotel (cut open like a dollhouse), lobby, terrace and signage.
import { WORLD, SLOTS } from '../data/hotel.js';
import { rgba, mix, shade, roundRect, ellipse, circle, flicker, rng } from './util.js';
import { drawRoomInterior, drawUnbuilt, drawFlames, RW, RH } from './furniture.js';
import { drawScript } from './script.js';
import { drawKeepsake } from './props.js';

const G = WORLD.ground;
const RM = WORLD.room;
const LB = WORLD.lobby;
const HX0 = 800, HX1 = 1500;
const CUT = '#4b2f2a';

export function drawCliff(ctx, t) {
  // the seaward face of the cliff, as one irregular edge
  const edge = [[652, G], [640, 630], [656, 668], [634, 712], [646, 750], [618, 796], [628, 840], [596, 890], [584, 945]];
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(edge[0][0], edge[0][1]);
    for (let i = 1; i < edge.length; i++) {
      const [px, py] = edge[i - 1], [x, y] = edge[i];
      ctx.quadraticCurveTo(px - 6, (py + y) / 2, x, y);
    }
    ctx.lineTo(570, 1600); ctx.lineTo(4200, 1600); ctx.lineTo(4200, G); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, G, 0, 980);
  g.addColorStop(0, '#a6846f'); g.addColorStop(0.45, '#7a5d62'); g.addColorStop(1, '#3e3349');
  face(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); face(); ctx.clip();
  // strata bands with rounded stones
  const r = rng(5);
  const bands = ['#bb9a80', '#a88470', '#9c7a72', '#8b6c6e', '#7a5f68', '#6a5262', '#5a475a'];
  let y = G + 14;
  for (let b = 0; y < 1000; b++) {
    const hgt = 30 + r() * 22;
    ctx.fillStyle = rgba(bands[Math.min(b, bands.length - 1)], 0.7);
    ctx.beginPath();
    ctx.moveTo(560, y + 6);
    for (let x = 560; x <= 2400; x += 80) ctx.lineTo(x, y + Math.sin(x * 0.013 + b) * 5);
    ctx.lineTo(2400, y + hgt); ctx.lineTo(560, y + hgt); ctx.closePath(); ctx.fill();
    // stones
    for (let k = 0; k < 26; k++) {
      const sx = 600 + r() * 1300, sy = y + 6 + r() * (hgt - 12), sw = 10 + r() * 26, sh = 5 + r() * 9;
      ctx.fillStyle = rgba(mix(bands[Math.min(b, bands.length - 1)], '#2e2030', 0.25), 0.55);
      roundRect(ctx, sx, sy, sw, sh, sh / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,236,210,0.16)';
      roundRect(ctx, sx + 2, sy, sw - 4, 2, 1); ctx.fill();
    }
    // a soft highlight line at the top of each band
    ctx.strokeStyle = 'rgba(255,230,200,0.14)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(560, y + 6); for (let x = 560; x <= 2400; x += 80) ctx.lineTo(x, y + Math.sin(x * 0.013 + b) * 5); ctx.stroke();
    y += hgt;
  }
  // shade the turning face near the sea edge
  const eg = ctx.createLinearGradient(560, 0, 760, 0);
  eg.addColorStop(0, 'rgba(255,225,190,0.28)'); eg.addColorStop(0.15, 'rgba(255,225,190,0.05)'); eg.addColorStop(0.4, 'rgba(40,25,45,0.18)'); eg.addColorStop(1, 'rgba(40,25,45,0)');
  ctx.fillStyle = eg; ctx.fillRect(560, G, 220, 400);
  // roots under the turf
  ctx.strokeStyle = 'rgba(70,45,35,0.5)'; ctx.lineWidth = 1.2;
  for (let k = 0; k < 40; k++) { const rx = 660 + k * 37 + r() * 20; ctx.beginPath(); ctx.moveTo(rx, G + 8); ctx.quadraticCurveTo(rx + 4, G + 16, rx - 2 + r() * 6, G + 20 + r() * 12); ctx.stroke(); }
  ctx.restore();
  // ledges with moss down the seaward face
  for (const [lx, ly] of edge.slice(1, -1)) {
    ellipse(ctx, lx + 8, ly - 1, 12, 3.2, '#5f8a55');
    ellipse(ctx, lx + 6, ly - 2.5, 7, 2, '#7da867');
  }

  // grass cap
  ctx.fillStyle = '#6f9a5c';
  ctx.beginPath();
  ctx.moveTo(646, G + 1);
  ctx.quadraticCurveTo(648, G - 8, 666, G - 6);
  ctx.lineTo(4200, G - 6); ctx.lineTo(4200, G + 10);
  ctx.lineTo(700, G + 10); ctx.quadraticCurveTo(660, G + 16, 646, G + 1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#86b06a'; ctx.lineWidth = 1.4;
  for (let x = 652; x < 2400; x += 7) {
    const sway = Math.sin(t * 1.4 + x * 0.05) * 1.6;
    ctx.beginPath(); ctx.moveTo(x, G - 4); ctx.quadraticCurveTo(x + sway, G - 10, x + sway * 1.6 + 1, G - 13 - (x % 3) * 2); ctx.stroke();
  }
  // wildflowers
  for (let i = 0; i < 26; i++) {
    const x = 1520 + i * 23 + (i % 3) * 7;
    circle(ctx, x, G - 10 - (i % 4) * 2, 1.8, i % 3 ? '#f2d6e0' : '#f4c95d');
  }
  for (let i = 0; i < 6; i++) circle(ctx, 664 + i * 11, G - 9 - (i % 2) * 3, 1.6, i % 2 ? '#f2b6c6' : '#fff2d0');

  // rocks and surf at the base
  const rk = [[560, 930, 46, 18], [640, 945, 40, 14], [500, 955, 30, 10], [700, 960, 52, 16]];
  for (const [x, y, w, h] of rk) { ellipse(ctx, x, y, w, h, '#4e3e48'); ellipse(ctx, x - w * 0.2, y - h * 0.35, w * 0.6, h * 0.4, '#6a5660'); }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const ph = (t * 0.35 + i / 8) % 1;
    ctx.lineWidth = 2.5 * (1 - ph);
    const x = 470 + i * 38;
    ctx.beginPath(); ctx.moveTo(x - 20 - ph * 10, 945 - ph * 8); ctx.quadraticCurveTo(x, 935 - ph * 14, x + 20 + ph * 10, 945 - ph * 8); ctx.stroke();
  }

  // a windswept pine and a garden fence beyond the hotel
  drawTree(ctx, 1640, G - 4, t);
  ctx.strokeStyle = '#8a6a4c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1560, G - 18); ctx.lineTo(1760, G - 18); ctx.moveTo(1560, G - 10); ctx.lineTo(1760, G - 10); ctx.stroke();
  for (let x = 1560; x <= 1760; x += 20) { ctx.fillStyle = '#9a7a5a'; ctx.fillRect(x - 1.5, G - 24, 3, 22); }
}

function drawTree(ctx, x, y, t) {
  const sway = Math.sin(t * 0.8) * 2;
  ctx.fillStyle = '#5e4436';
  ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.quadraticCurveTo(x - 2, y - 50, x - 18 + sway, y - 110); ctx.lineTo(x - 12 + sway, y - 110); ctx.quadraticCurveTo(x + 4, y - 50, x + 5, y); ctx.fill();
  const blobs = [[-50, -110, 34], [-20, -128, 30], [-62, -132, 24], [6, -108, 24], [-34, -150, 22]];
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx + sway, y + dy + 6, r * 1.2, r * 0.6, '#3e6650');
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx + sway, y + dy, r * 1.15, r * 0.55, '#557f5e');
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx - 4 + sway, y + dy - 6, r * 0.7, r * 0.28, 'rgba(160,200,140,0.35)');
}

// ---------------- the hotel ----------------
export function drawHotel(ctx, state, scene, P, t, light) {
  const fx = state.effects || {};
  drawRoofAndTurret(ctx, state, P, t, light);

  // foundation
  ctx.fillStyle = '#8c7f78'; ctx.fillRect(HX0 - 14, G, HX1 - HX0 + 28, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(HX0 - 14, G, HX1 - HX0 + 28, 3);
  ctx.strokeStyle = 'rgba(60,45,45,0.3)'; ctx.lineWidth = 1;
  for (let x = HX0 - 14; x < HX1 + 14; x += 28) { ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x, G + 20); ctx.stroke(); }

  drawLobby(ctx, state, scene, P, t, light);

  // upstairs rooms
  for (let i = 0; i < SLOTS.length; i++) {
    const room = state.rooms[i];
    ctx.save();
    ctx.translate(RM.x0 + i * RW, RM.y);
    ctx.beginPath(); ctx.rect(0, 0, RW, RH); ctx.clip();
    const env = {
      P, script: !!fx.script, quilt: null, lit: false,
      light: (x, y, r, c, a) => light(RM.x0 + i * RW + x, RM.y + y, r, c, a),
    };
    if (room.built) drawRoomInterior(ctx, room, i, SLOTS[i], t, env);
    else drawUnbuilt(ctx, t, i);
    // the guest staying here
    const g = scene.guest;
    if (g && g.inRoom === i) scene.drawGuestInRoom?.(ctx, room, env);
    // soft night glow in occupied rooms even without a lamp
    if (room.built && g && g.inRoom === i && !env.lit) light(RM.x0 + i * RW + 90, RM.y + 80, 80, '#ffcf8a', 0.18);
    ctx.restore();
  }

  // dollhouse cut: outer frame, floor slab, partitions
  ctx.fillStyle = CUT;
  ctx.fillRect(HX0 - 12, RM.y - 4, 12, G - RM.y + 4);
  ctx.fillRect(HX1, RM.y - 4, 12, G - RM.y + 4);
  ctx.fillRect(HX0 - 12, RM.y + RH, HX1 - HX0 + 24, LB.y - RM.y - RH);
  ctx.fillStyle = '#6d4a3e';
  ctx.fillRect(HX0 - 12, RM.y + RH, HX1 - HX0 + 24, 2.5);
  for (let i = 1; i < SLOTS.length; i++) { ctx.fillStyle = CUT; ctx.fillRect(RM.x0 + i * RW - 3.5, RM.y, 7, RH); }
  // cream facade edging on the cut
  ctx.fillStyle = '#efe2c9';
  ctx.fillRect(HX0 - 16, RM.y - 6, 4, G - RM.y + 6);
  ctx.fillRect(HX1 + 12, RM.y - 6, 4, G - RM.y + 6);

  // entrance on the right: awning, lantern and door
  const dx = HX1 + 16;
  ctx.fillStyle = '#5a3a2e'; ctx.fillRect(dx, G - 82, 4, 82);
  ctx.fillStyle = '#2f6f78';
  ctx.beginPath(); ctx.moveTo(dx - 4, G - 96); ctx.lineTo(dx + 46, G - 88); ctx.lineTo(dx + 46, G - 78); ctx.lineTo(dx - 4, G - 84); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f1e4cb';
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(dx + k * 10, G - 79 + k * 0.6); ctx.lineTo(dx + k * 10 + 5, G - 74 + k * 0.6); ctx.lineTo(dx + k * 10 + 10, G - 78 + k * 0.6); ctx.fill(); }
  const lf = flicker(t, 9);
  ctx.fillStyle = '#3a2a24'; ctx.fillRect(dx + 8, G - 68, 2, 10);
  roundRect(ctx, dx + 3, G - 60, 12, 16, 3); ctx.fillStyle = '#2b2b2b'; ctx.fill();
  ctx.fillStyle = rgba('#ffe3a0', 0.4 + 0.5 * P.lights * lf); ctx.fillRect(dx + 5, G - 57, 8, 10);
  light(dx + 9, G - 52, 70, '#ffc57a', 0.5 * P.lights * lf);
  // stepping stones toward the path
  for (let k = 0; k < 5; k++) ellipse(ctx, dx + 30 + k * 26, G - 2, 9, 2.4, '#a39488');
}

function drawRoofAndTurret(ctx, state, P, t, light) {
  const fx = state.effects || {};
  const rb = RM.y - 4; // roof base
  // chimneys
  for (const cx of [1205, 1395]) {
    ctx.fillStyle = '#9a5a46'; ctx.fillRect(cx, rb - 128, 26, 60);
    ctx.fillStyle = '#7a4434'; ctx.fillRect(cx - 3, rb - 134, 32, 8);
    ctx.strokeStyle = 'rgba(60,30,25,0.35)'; ctx.lineWidth = 1;
    for (let y = rb - 120; y < rb - 70; y += 8) { ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 26, y); ctx.stroke(); }
    if (fx.fireplace) {
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.18 + k / 6 + cx * 0.001) % 1;
        circle(ctx, cx + 13 + Math.sin(ph * 5 + k) * 6 - ph * 40, rb - 140 - ph * 110, 6 + ph * 18, rgba(mix('#e8e2dc', P.cloudShade, 0.4), 0.45 * (1 - ph)));
      }
    }
  }
  // mansard roof
  const rg = ctx.createLinearGradient(0, rb - 96, 0, rb);
  rg.addColorStop(0, '#2c4f61'); rg.addColorStop(1, '#3b6577');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(HX0 - 28, rb); ctx.lineTo(HX0 + 18, rb - 92); ctx.lineTo(HX1 - 18, rb - 92); ctx.lineTo(HX1 + 28, rb); ctx.closePath(); ctx.fill();
  // shingles
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(20,40,50,0.35)'; ctx.lineWidth = 1;
  for (let y = rb - 88, row = 0; y < rb; y += 9, row++) {
    ctx.beginPath();
    for (let x = HX0 - 40 + (row % 2) * 7; x < HX1 + 40; x += 14) { ctx.moveTo(x, y); ctx.arc(x + 7, y, 7, Math.PI, 0, true); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#24404f'; ctx.fillRect(HX0 + 12, rb - 98, HX1 - HX0 - 24, 8);
  // eaves trim with dentils
  ctx.fillStyle = '#efe2c9'; ctx.fillRect(HX0 - 32, rb - 2, HX1 - HX0 + 64, 8);
  ctx.fillStyle = '#d6c4a4';
  for (let x = HX0 - 28; x < HX1 + 28; x += 10) ctx.fillRect(x, rb + 6, 5, 4);

  // dormer windows
  for (const dxw of [930, 1330]) {
    ctx.fillStyle = '#efe2c9';
    ctx.beginPath(); ctx.moveTo(dxw - 22, rb - 30); ctx.lineTo(dxw, rb - 62); ctx.lineTo(dxw + 22, rb - 30); ctx.closePath(); ctx.fill();
    ctx.fillRect(dxw - 18, rb - 34, 36, 30);
    const lit = P.lights;
    ctx.fillStyle = rgba(mix('#38566a', '#ffd690', lit * 0.85));
    roundRect(ctx, dxw - 12, rb - 32, 24, 24, 10); ctx.fill();
    ctx.strokeStyle = '#efe2c9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(dxw, rb - 32); ctx.lineTo(dxw, rb - 8); ctx.stroke();
    light(dxw, rb - 20, 50, '#ffcf80', 0.35 * lit);
  }

  // facade sign
  const sx = 1150, sy = rb - 50;
  ctx.fillStyle = 'rgba(20,20,30,0.25)'; roundRect(ctx, sx - 118, sy - 22, 240, 50, 8); ctx.fill();
  ctx.fillStyle = '#1f3d4a'; roundRect(ctx, sx - 120, sy - 25, 240, 48, 8); ctx.fill();
  ctx.strokeStyle = '#d9b25c'; ctx.lineWidth = 1.6; roundRect(ctx, sx - 115, sy - 20, 230, 38, 6); ctx.stroke();
  if (fx.script) {
    drawScript(ctx, 'LAST LIGHT HOTEL', sx, sy + 5, 20, '#f0cd7a', { nib: 0.1 });
  } else {
    ctx.fillStyle = '#f0cd7a'; ctx.font = '700 18px "Cormorant Garamond", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const word = 'LAST LIGHT HOTEL';
    const sp = 3.2;
    const tw = ctx.measureText(word).width + sp * (word.length - 1);
    let cx = sx - tw / 2;
    ctx.textAlign = 'left';
    for (const ch of word) { ctx.fillText(ch, cx, sy + 1); cx += ctx.measureText(ch).width + sp; }
    ctx.textAlign = 'center';
  }
  light(sx, sy, 160, '#ffd48a', 0.22 * P.lights);

  drawTurret(ctx, fx, P, t, light);
}

function drawTurret(ctx, fx, P, t, light) {
  const x = 815, base = RM.y - 4;
  // tower body
  const tg = ctx.createLinearGradient(x - 30, 0, x + 30, 0);
  tg.addColorStop(0, '#c9b89b'); tg.addColorStop(0.5, '#efe3cc'); tg.addColorStop(1, '#c6b495');
  ctx.fillStyle = tg;
  ctx.fillRect(x - 27, base - 150, 54, 152);
  ctx.strokeStyle = 'rgba(120,95,70,0.25)'; ctx.lineWidth = 1;
  for (let y = base - 140; y < base; y += 12) { ctx.beginPath(); ctx.moveTo(x - 27, y); ctx.lineTo(x + 27, y); ctx.stroke(); }
  // small window
  ctx.fillStyle = rgba(mix('#38566a', '#ffd690', P.lights * 0.8));
  roundRect(ctx, x - 6, base - 112, 12, 22, 6); ctx.fill();
  // gallery
  ctx.fillStyle = '#2c4f61'; ctx.fillRect(x - 34, base - 156, 68, 8);
  ctx.strokeStyle = '#2c4f61'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - 34, base - 172); ctx.lineTo(x + 34, base - 172); ctx.stroke();
  for (let k = -32; k <= 32; k += 8) { ctx.beginPath(); ctx.moveTo(x + k, base - 172); ctx.lineTo(x + k, base - 156); ctx.stroke(); }
  // lantern room
  const lit = !!fx.beam;
  const lampOn = lit ? Math.max(0.35, P.lights) : 0;
  ctx.fillStyle = lit ? rgba(mix('#bfe2e6', '#fff2c0', lampOn)) : '#5b7681';
  ctx.fillRect(x - 18, base - 192, 36, 36);
  ctx.strokeStyle = '#24404f'; ctx.lineWidth = 2;
  for (let k = -18; k <= 18; k += 12) { ctx.beginPath(); ctx.moveTo(x + k, base - 192); ctx.lineTo(x + k, base - 156); ctx.stroke(); }
  if (lit) drawKeepsake(ctx, 'lens', x, base - 172, 26, t);
  // dome
  ctx.fillStyle = '#2c4f61';
  ctx.beginPath(); ctx.moveTo(x - 24, base - 190); ctx.quadraticCurveTo(x, base - 232, x + 24, base - 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9b25c'; circle(ctx, x, base - 216, 3.4); ctx.fill(); ctx.fillRect(x - 1, base - 230, 2, 14);
  if (lit) {
    const L = lampOn;
    light(x, base - 174, 70, '#fff0b8', 0.8 * L);
    ctx._beam = { x, y: base - 174, on: P.stars };
  } else ctx._beam = null;
}

export function drawBeam(ctx, beam, t) {
  if (!beam || beam.on < 0.25) return;
  const a = (beam.on - 0.25) / 0.75;
  const th = t * 0.7;
  const c = Math.cos(th), s = Math.sin(th);
  const len = 1500 * Math.abs(c);
  const dir = c > 0 ? -1 : 1; // sweep over the sea (left) and back over the land
  const spread = 60 + 40 * (1 - Math.abs(c));
  if (len > 20) {
    const g = ctx.createLinearGradient(beam.x, beam.y, beam.x + dir * len, beam.y);
    g.addColorStop(0, `rgba(255,244,200,${0.55 * a})`);
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(beam.x, beam.y - 4); ctx.lineTo(beam.x + dir * len, beam.y - spread - 30); ctx.lineTo(beam.x + dir * len, beam.y + spread * 0.6); ctx.lineTo(beam.x, beam.y + 4);
    ctx.closePath(); ctx.fill();
  }
  // flash when it points at us
  const toward = Math.max(0, s) * Math.pow(1 - Math.abs(c), 3);
  if (toward > 0.01) {
    const gr = ctx.createRadialGradient(beam.x, beam.y, 0, beam.x, beam.y, 260);
    gr.addColorStop(0, `rgba(255,250,220,${0.9 * toward * a})`);
    gr.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = gr; ctx.fillRect(beam.x - 260, beam.y - 260, 520, 520);
  }
}

// ---------------- lobby ----------------
function drawLobby(ctx, state, scene, P, t, light) {
  const fx = state.effects || {};
  const x0 = LB.x, y0 = LB.y, w = LB.w, h = LB.h;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  // wallpaper: deep sea-green with gold pinstripes
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#47706a'); g.addColorStop(1, '#5b857a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(232,196,120,0.16)';
  for (let x = 10; x < w; x += 22) ctx.fillRect(x, 0, 1.2, h - 40);
  ctx.fillStyle = '#3c5d58'; ctx.fillRect(0, h - 42, w, 30);
  ctx.fillStyle = '#d9b25c'; ctx.fillRect(0, h - 43, w, 2);
  // floor: checker tiles
  for (let x = 0, k = 0; x < w; x += 14, k++) { ctx.fillStyle = k % 2 ? '#e9dcc4' : '#2f5560'; ctx.fillRect(x, h - 12, 14, 6); ctx.fillStyle = k % 2 ? '#2f5560' : '#e9dcc4'; ctx.fillRect(x, h - 6, 14, 6); }
  ctx.fillStyle = 'rgba(40,25,15,0.25)'; ctx.fillRect(0, h - 12, w, 2);
  const ceil = ctx.createLinearGradient(0, 0, 0, 24);
  ceil.addColorStop(0, 'rgba(20,20,30,0.35)'); ceil.addColorStop(1, 'rgba(20,20,30,0)');
  ctx.fillStyle = ceil; ctx.fillRect(0, 0, w, 24);

  // terrace doors (left)
  ctx.fillStyle = '#efe2c9'; roundRect(ctx, 10, 22, 54, h - 34, 24); ctx.fill();
  ctx.fillStyle = rgba(mix(P.low, P.sea1, 0.4)); roundRect(ctx, 15, 27, 44, h - 44, 20); ctx.fill();
  ctx.strokeStyle = '#efe2c9'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(37, 27); ctx.lineTo(37, h - 17); ctx.moveTo(15, 62); ctx.lineTo(59, 62); ctx.stroke();

  // keepsake shelf + sign
  const shX = 84;
  ctx.fillStyle = '#6b4a34'; ctx.fillRect(shX, 46, 120, 4); ctx.fillRect(shX, 84, 120, 4);
  ctx.fillStyle = '#5a3a28'; ctx.fillRect(shX + 6, 50, 3, 6); ctx.fillRect(shX + 110, 50, 3, 6); ctx.fillRect(shX + 6, 88, 3, 6); ctx.fillRect(shX + 110, 88, 3, 6);
  drawWallSign(ctx, 'Keepsakes', shX + 60, 22, !!fx.script, 9);
  const has = (id) => state.keepsakes.includes(id);
  // generic slots: one per collected keepsake
  const owned = state.keepsakes;
  const spots = [[shX + 24, 36], [shX + 62, 36], [shX + 98, 36], [shX + 24, 74], [shX + 62, 74], [shX + 98, 74]];
  const ARTS = scene.keepsakeArt || {};
  owned.forEach((id, k) => {
    const sp = spots[k]; if (!sp) return;
    drawKeepsake(ctx, ARTS[id] || 'parcel', sp[0], sp[1], 22, t, { light: (lx, ly, r, c, a) => light(x0 + lx, y0 + ly, r, c, a) });
  });
  if (!owned.length) {
    ctx.fillStyle = 'rgba(240,225,190,0.35)'; ctx.font = 'italic 500 8px "Cormorant Garamond", serif'; ctx.textAlign = 'center';
    ctx.fillText('waiting to be filled', shX + 60, 80);
  }
  // framed alphabet on the wall once received
  if (has('lost-alphabet')) {
    ctx.fillStyle = '#6b4a34'; roundRect(ctx, shX + 18, 98, 84, 22, 3); ctx.fill();
    ctx.fillStyle = '#f4e9d2'; ctx.fillRect(shX + 21, 101, 78, 16);
    drawScript(ctx, 'AUMEREL', shX + 60, 113, 9, '#3a2a40', { flourish: false });
  }

  // piano (beneath Room II)
  const pX = 222;
  ctx.fillStyle = '#2e1f22'; roundRect(ctx, pX, 58, 96, 64, 4); ctx.fill();
  ctx.fillStyle = '#3e2a2c'; ctx.fillRect(pX + 6, 64, 84, 30);
  ctx.fillStyle = '#f4ecdc'; ctx.fillRect(pX + 4, 94, 88, 6);
  ctx.fillStyle = '#1e1416'; for (let k = 0; k < 14; k++) if (k % 7 !== 2 && k % 7 !== 6) ctx.fillRect(pX + 8 + k * 6, 94, 3, 3.5);
  ctx.fillStyle = '#2e1f22'; ctx.fillRect(pX + 8, 100, 4, 22); ctx.fillRect(pX + 84, 100, 4, 22);
  // sheet music + candle
  ctx.fillStyle = '#efe4cc'; ctx.fillRect(pX + 36, 70, 22, 16);
  ctx.strokeStyle = 'rgba(60,40,40,0.4)'; ctx.lineWidth = 0.5; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(pX + 38, 73 + k * 3.4); ctx.lineTo(pX + 56, 73 + k * 3.4); ctx.stroke(); }
  ctx.fillStyle = '#f6ecd6'; ctx.fillRect(pX + 80, 46, 4, 12);
  drawFlames(ctx, pX + 82, 46, 2, t, 1);
  light(x0 + pX + 82, y0 + 44, 60, '#ffc57a', 0.45 * P.lights * flicker(t, 2));
  // piano stool
  ctx.fillStyle = '#7a3e3a'; roundRect(ctx, pX + 36, 104, 26, 6, 3); ctx.fill();
  ctx.fillStyle = '#2e1f22'; ctx.fillRect(pX + 40, 110, 3, 13); ctx.fillRect(pX + 55, 110, 3, 13);
  // musical notes drifting at dusk
  if (P.lights > 0.5 && P.stars < 0.9) {
    ctx.fillStyle = rgba('#f6e2b0', 0.6);
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.25 + k / 3) % 1;
      const nx = pX + 50 + Math.sin(ph * 6 + k) * 10, ny = 56 - ph * 40;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      circle(ctx, nx, ny, 2.2); ctx.fill(); ctx.fillRect(nx + 1.6, ny - 9, 0.9, 9);
      ctx.globalAlpha = 1;
    }
  }

  // hearth (after the Ember Hearth) + armchair
  const hX = 352;
  if (fx.fireplace) {
    ctx.fillStyle = '#a89888'; ctx.fillRect(hX, 70, 52, 53);
    ctx.fillStyle = '#6a3e2c'; ctx.fillRect(hX - 5, 64, 62, 7);
    ctx.fillStyle = '#2b1d1c'; ctx.beginPath(); ctx.moveTo(hX + 10, 123); ctx.lineTo(hX + 10, 92); ctx.quadraticCurveTo(hX + 26, 80, hX + 42, 92); ctx.lineTo(hX + 42, 123); ctx.fill();
    drawFlames(ctx, hX + 26, 121, 11, t, 1);
    light(x0 + hX + 26, y0 + 108, 140, '#ff9a4a', 0.55 * flicker(t, 6));
  } else {
    // a big potted palm instead
    ctx.fillStyle = '#b7704a'; ctx.beginPath(); ctx.moveTo(hX + 14, 104); ctx.lineTo(hX + 38, 104); ctx.lineTo(hX + 34, 123); ctx.lineTo(hX + 18, 123); ctx.fill();
    ctx.strokeStyle = '#4f7d4d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.38 + Math.sin(t * 0.7 + k) * 0.03;
      ctx.beginPath(); ctx.moveTo(hX + 26, 104); ctx.quadraticCurveTo(hX + 26 + Math.cos(a) * 20, 104 + Math.sin(a) * 30, hX + 26 + Math.cos(a) * 34, 104 + Math.sin(a) * 38 + 14); ctx.stroke();
    }
  }
  // armchair
  const aX = 410;
  ctx.fillStyle = '#b5573f'; roundRect(ctx, aX, 86, 34, 30, 8); ctx.fill();
  ctx.fillStyle = '#c96a4c'; roundRect(ctx, aX + 4, 100, 30, 12, 5); ctx.fill();
  ctx.fillStyle = '#9a4634'; roundRect(ctx, aX - 3, 96, 9, 20, 4); ctx.fill(); roundRect(ctx, aX + 30, 96, 9, 20, 4); ctx.fill();
  ctx.fillStyle = '#4a3024'; ctx.fillRect(aX + 2, 116, 3, 7); ctx.fillRect(aX + 30, 116, 3, 7);

  // chandelier
  const cX = 300;
  ctx.strokeStyle = '#2e2a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cX, 0); ctx.lineTo(cX, 12); ctx.stroke();
  ctx.strokeStyle = '#d4a84f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(cX, 16, 18, 4, 0, 0, Math.PI); ctx.stroke();
  for (const dx of [-18, -6, 6, 18]) { ctx.fillStyle = '#fff5d8'; ctx.fillRect(cX + dx - 1, 10, 2, 5); circle(ctx, cX + dx, 9, 1.6, rgba('#ffe7a0', 0.6 + 0.4 * P.lights)); }
  light(x0 + cX, y0 + 14, 170, '#ffd28a', 0.4 * P.lights);

  // reception desk
  const dX = 470;
  drawWallSign(ctx, 'Reception', dX + 62, 18, !!fx.script, 10);
  // key board
  ctx.fillStyle = '#6b4a34'; roundRect(ctx, dX + 22, 30, 80, 30, 3); ctx.fill();
  ctx.fillStyle = '#7d5a40'; ctx.fillRect(dX + 25, 33, 74, 24);
  for (let k = 0; k < SLOTS.length; k++) {
    const kx = dX + 34 + k * 18;
    circle(ctx, kx, 38, 1.2, '#d4a84f');
    const occupied = scene.guest && scene.guest.inRoom === k;
    if (!occupied && state.rooms[k].built) {
      ctx.strokeStyle = '#d4a84f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(kx, 38); ctx.lineTo(kx, 48); ctx.stroke();
      circle(ctx, kx, 50, 2.2, '#d4a84f');
      ctx.fillStyle = '#c0573f'; ctx.fillRect(kx - 2, 51, 4, 5);
    }
  }
  ctx.fillStyle = '#5a3a2a'; roundRect(ctx, dX, 82, 124, 41, 3); ctx.fill();
  ctx.fillStyle = '#8a5a3c'; ctx.fillRect(dX - 4, 78, 132, 6);
  ctx.strokeStyle = 'rgba(30,15,10,0.35)'; ctx.lineWidth = 1;
  for (let k = 0; k < 4; k++) { roundRect(ctx, dX + 8 + k * 29, 90, 22, 26, 2); ctx.stroke(); }
  // bell, ledger, banker's lamp
  ellipse(ctx, dX + 22, 78, 6, 1.5, '#7a5a2a');
  ctx.fillStyle = '#e0b44c'; ctx.beginPath(); ctx.arc(dX + 22, 77, 5, Math.PI, 0); ctx.fill();
  circle(ctx, dX + 22, 71.5, 1.2, '#e0b44c');
  ctx.fillStyle = '#f4ead4'; ctx.save(); ctx.translate(dX + 54, 76); ctx.rotate(-0.06); ctx.fillRect(0, -3, 24, 4); ctx.restore();
  ctx.fillStyle = '#7a2e2e'; ctx.fillRect(dX + 54, 75.5, 24, 2);
  ctx.fillStyle = '#d4a84f'; ctx.fillRect(dX + 100, 66, 2, 12); ellipse(ctx, dX + 101, 78, 6, 1.6, '#b98a3e');
  ctx.fillStyle = '#2f6b4a'; ctx.beginPath(); ctx.moveTo(dX + 92, 68); ctx.lineTo(dX + 110, 68); ctx.lineTo(dX + 106, 62); ctx.lineTo(dX + 96, 62); ctx.fill();
  light(x0 + dX + 101, y0 + 70, 70, '#fff0b0', 0.55 * Math.max(0.25, P.lights));

  // staircase on the right
  const sX = 600;
  ctx.fillStyle = '#6b4632';
  ctx.beginPath(); ctx.moveTo(sX, h - 12); ctx.lineTo(w - 8, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h - 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a3c';
  const steps = 9;
  for (let k = 0; k < steps; k++) {
    const sx2 = sX + (k / steps) * (w - 8 - sX), sy2 = h - 12 - (k / steps) * (h - 12);
    ctx.fillRect(sx2, sy2 - 3, (w - sX) / steps + 4, 3);
  }
  ctx.strokeStyle = '#d9b25c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(sX - 6, h - 40); ctx.lineTo(w - 14, -24); ctx.stroke();
  ctx.lineWidth = 0.8;
  for (let k = 0; k < 9; k++) { const bx = sX + k * 11, by = h - 12 - k * 11 * ((h - 12) / (w - 8 - sX)); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 3, by - 28); ctx.stroke(); }
  ctx.restore();

  // the lobby is a cut too: the right wall gets a doorway
  ctx.fillStyle = 'rgba(255,220,160,0.08)';
}

function drawWallSign(ctx, text, cx, cy, script, size) {
  const w = script ? 72 : text.length * size * 0.55 + 22;
  ctx.fillStyle = '#2a4650'; roundRect(ctx, cx - w / 2, cy - size * 0.95, w, size * 1.7, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(217,178,92,0.7)'; ctx.lineWidth = 0.8; roundRect(ctx, cx - w / 2 + 2, cy - size * 0.95 + 2, w - 4, size * 1.7 - 4, 3); ctx.stroke();
  if (script) drawScript(ctx, text.toUpperCase().slice(0, 7), cx, cy + size * 0.35, size * 0.95, '#f0cd7a', { flourish: false, nib: 0.12 });
  else {
    ctx.fillStyle = '#f0cd7a'; ctx.font = `600 ${size}px "Cormorant Garamond", serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy - 0.5);
  }
}

// ---------------- terrace ----------------
export function drawTerrace(ctx, state, scene, P, t, light) {
  const fx = state.effects || {};
  const x0 = WORLD.terrace.x, x1 = x0 + WORLD.terrace.w;
  // posts down to the cliff
  ctx.fillStyle = '#5e3e2c';
  ctx.fillRect(x0 + 18, G + 6, 6, 70); ctx.fillRect(x0 + 70, G + 6, 6, 40);
  ctx.save(); ctx.translate(x0 + 20, G + 70); ctx.rotate(-0.8); ctx.fillRect(0, -2, 60, 4); ctx.restore();
  // deck
  ctx.fillStyle = '#8a5a3c'; ctx.fillRect(x0, G - 2, x1 - x0, 10);
  ctx.fillStyle = '#b07b52'; ctx.fillRect(x0, G - 3, x1 - x0, 3);
  ctx.strokeStyle = 'rgba(50,30,20,0.35)'; ctx.lineWidth = 1;
  for (let x = x0 + 12; x < x1; x += 12) { ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x, G + 8); ctx.stroke(); }
  // railing
  ctx.fillStyle = '#efe2c9';
  ctx.fillRect(x0, G - 40, 4, 38);
  ctx.fillRect(x0, G - 42, x1 - x0, 4);
  for (let x = x0 + 10; x < x1; x += 11) ctx.fillRect(x, G - 38, 2.2, 36);
  ctx.fillStyle = 'rgba(80,60,50,0.15)'; ctx.fillRect(x0, G - 38, x1 - x0, 2);

  // lamp post + string lights to the hotel
  const px = x0 + 8;
  ctx.fillStyle = '#2f3b44'; ctx.fillRect(px - 2, G - 120, 4, 120);
  ellipse(ctx, px, G - 122, 5, 2.4, '#2f3b44');
  const lit = P.lights;
  const ax = px, ay = G - 118, bx = WORLD.room.x0 - 12, by = WORLD.lobby.y + 6;
  ctx.strokeStyle = 'rgba(40,40,50,0.7)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, by + 34, bx, by); ctx.stroke();
  for (let k = 1; k < 12; k++) {
    const u = k / 12;
    const qx = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * ((ax + bx) / 2) + u * u * bx;
    const qy = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * (by + 34) + u * u * by;
    const tw = 0.75 + 0.25 * Math.sin(t * 2 + k * 1.7);
    const col = ['#ffd98a', '#ffb98a', '#fff0c0'][k % 3];
    circle(ctx, qx, qy + 3, 2.4, rgba(mix('#8a7a6a', col, Math.min(1, lit * 1.4)), 1));
    light(qx, qy + 3, 26, col, 0.55 * lit * tw);
  }
  drawWallSign(ctx, 'Terrace', px + 30, G - 58, !!fx.script, 8);

  // table + chairs
  const tx = 708;
  const chair = (cx, flip) => {
    ctx.save(); ctx.translate(cx, G); ctx.scale(flip, 1);
    ctx.fillStyle = '#5e3e2c'; ctx.fillRect(-8, -22, 16, 3); ctx.fillRect(-8, -20, 2.5, 20); ctx.fillRect(5.5, -20, 2.5, 20);
    ctx.fillRect(5.5, -44, 2.5, 24); ctx.fillRect(5, -44, 3.5, 3);
    ctx.fillStyle = '#d97c66'; roundRect(ctx, -8, -25, 16, 4, 2); ctx.fill();
    ctx.restore();
  };
  chair(672, -1);
  chair(748, 1);
  ctx.fillStyle = '#4e3426'; ctx.fillRect(tx - 2, G - 26, 4, 26); ctx.fillRect(tx - 12, G - 3, 24, 3);
  ellipse(ctx, tx, G - 27, 30, 5, '#f4ecdc');
  ctx.fillStyle = '#f4ecdc'; ctx.beginPath(); ctx.moveTo(tx - 30, G - 27); ctx.lineTo(tx - 28, G - 16); ctx.quadraticCurveTo(tx, G - 13, tx + 28, G - 16); ctx.lineTo(tx + 30, G - 27); ctx.fill();
  ctx.strokeStyle = 'rgba(200,110,90,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx - 28, G - 19); ctx.quadraticCurveTo(tx, G - 16, tx + 28, G - 19); ctx.stroke();
  // a candle jar on the table, lit from dinner onward
  ctx.fillStyle = 'rgba(230,240,240,0.6)'; ctx.fillRect(tx - 6, G - 38, 7, 10);
  if (lit > 0.3) { drawFlames(ctx, tx - 2.5, G - 31, 1.6, t, Math.min(1, lit)); light(tx - 2.5, G - 33, 60, '#ffc878', 0.5 * lit); }
  // teacup for the host
  ellipse(ctx, tx - 19, G - 28, 6, 1.6, '#e9e1d3');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - 23, G - 34, 8, 6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(tx - 14, G - 31, 2.2, -1.4, 1.4); ctx.stroke();
}

export const TABLE_DISH = { x: 721, y: WORLD.ground - 31 };
