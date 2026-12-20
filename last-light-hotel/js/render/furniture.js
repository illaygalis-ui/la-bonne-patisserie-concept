// Room interiors and furniture art. Everything is drawn in room-local coordinates:
// a room is 175 wide and 139 tall, the back wall meets the floor at y = 126.
import { rgba, mix, shade, roundRect, ellipse, circle, flicker, rng } from './util.js';
import { drawScript } from './script.js';

export const RW = 175, RH = 139, FLOOR = 126;

const WOOD = '#8a5a3c', WOOD_D = '#5e3a28', WOOD_L = '#b07b52';
const CREAM = '#f1e4cb', BRASS = '#d4a84f';

// ---------- walls & floor ----------
function drawWalls(ctx, stone, seed) {
  if (stone) {
    ctx.fillStyle = '#9d948a';
    ctx.fillRect(0, 0, RW, FLOOR);
    const r = rng(seed + 7);
    const rowH = 14;
    for (let y = 0, row = 0; y < FLOOR; y += rowH, row++) {
      let x = row % 2 ? -14 : 0;
      while (x < RW) {
        const w = 22 + r() * 16;
        const c = mix('#b3a99d', '#8c8279', r());
        ctx.fillStyle = rgba(c);
        roundRect(ctx, x + 1, y + 1, w - 2, rowH - 2, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,250,240,0.12)';
        ctx.fillRect(x + 2, y + 1.5, w - 5, 2);
        x += w;
      }
    }
    ctx.fillStyle = 'rgba(40,30,30,0.15)';
    ctx.fillRect(0, 0, RW, 8);
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#efe1c6');
  g.addColorStop(1, '#f6ecd8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, RW, FLOOR);
  // wallpaper: soft stripes with tiny sprigs
  ctx.fillStyle = 'rgba(205,160,120,0.12)';
  for (let x = 6; x < RW; x += 16) ctx.fillRect(x, 0, 5, FLOOR - 38);
  ctx.fillStyle = 'rgba(190,120,100,0.22)';
  for (let x = 14; x < RW; x += 16) for (let y = 12; y < FLOOR - 44; y += 18) circle(ctx, x + ((y / 18) % 2) * 2, y, 1.1);
  // wainscot
  ctx.fillStyle = '#d9c3a0';
  ctx.fillRect(0, FLOOR - 38, RW, 38);
  ctx.fillStyle = '#c7ad86';
  ctx.fillRect(0, FLOOR - 39, RW, 3);
  ctx.strokeStyle = 'rgba(120,85,55,0.22)'; ctx.lineWidth = 1;
  for (let x = 8; x < RW - 10; x += 34) { roundRect(ctx, x, FLOOR - 32, 26, 26, 2); ctx.stroke(); }
  // ceiling shadow
  const cg = ctx.createLinearGradient(0, 0, 0, 22);
  cg.addColorStop(0, 'rgba(70,40,40,0.25)'); cg.addColorStop(1, 'rgba(70,40,40,0)');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, RW, 22);
}

function drawFloor(ctx) {
  const g = ctx.createLinearGradient(0, FLOOR, 0, RH);
  g.addColorStop(0, '#9b6a45'); g.addColorStop(1, '#7a5034');
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR, RW, RH - FLOOR);
  ctx.strokeStyle = 'rgba(60,35,20,0.35)'; ctx.lineWidth = 0.8;
  for (let y = FLOOR + 4; y < RH; y += 4.5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(RW, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(40,25,15,0.25)';
  ctx.fillRect(0, FLOOR, RW, 2);
}

// ---------- items ----------
const ITEMS = {
  windowseat(ctx, t, env) {
    const x = 80, y = 24, w = 46, h = 56;
    // frame
    ctx.fillStyle = '#efe6d6';
    roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 22); ctx.fill();
    // view: sky + sea
    ctx.save();
    roundRect(ctx, x, y, w, h, 18); ctx.clip();
    const P = env.P;
    const sg = ctx.createLinearGradient(0, y, 0, y + h);
    sg.addColorStop(0, rgba(P.mid)); sg.addColorStop(0.62, rgba(P.low)); sg.addColorStop(0.63, rgba(P.sea1)); sg.addColorStop(1, rgba(P.sea2));
    ctx.fillStyle = sg; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = rgba(P.seaLine, 0.5); ctx.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      const yy = y + h * 0.7 + i * 4;
      const o = (t * 6 + i * 9) % 14;
      ctx.beginPath();
      for (let xx = x - 14 + o; xx < x + w; xx += 14) { ctx.moveTo(xx, yy); ctx.lineTo(xx + 5, yy); }
      ctx.stroke();
    }
    if (P.stars > 0.3) for (let i = 0; i < 6; i++) circle(ctx, x + 6 + ((i * 17) % 36), y + 6 + ((i * 11) % 22), 0.7, rgba('#fff', P.stars * 0.8));
    ctx.restore();
    // mullions
    ctx.strokeStyle = '#e6dac6'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h * 0.48); ctx.lineTo(x + w, y + h * 0.48); ctx.stroke();
    // curtains
    ctx.fillStyle = '#d97c66';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 6); ctx.quadraticCurveTo(x + 2, y + 24, x - 6, y + h + 4); ctx.lineTo(x - 12, y + h + 4); ctx.lineTo(x - 12, y - 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w + 8, y - 6); ctx.quadraticCurveTo(x + w - 2, y + 24, x + w + 6, y + h + 4); ctx.lineTo(x + w + 12, y + h + 4); ctx.lineTo(x + w + 12, y - 6); ctx.fill();
    ctx.fillStyle = '#7a4a3a'; ctx.fillRect(x - 14, y - 9, w + 28, 3);
    // seat
    ctx.fillStyle = WOOD; ctx.fillRect(x - 6, y + h + 6, w + 12, 18);
    ctx.fillStyle = WOOD_D; ctx.fillRect(x - 6, y + h + 20, w + 12, 4);
    ctx.fillStyle = '#e8a07c';
    roundRect(ctx, x - 7, y + h + 1, w + 14, 8, 4); ctx.fill();
    ctx.fillStyle = '#f2c9a6';
    roundRect(ctx, x + 2, y + h - 7, 14, 10, 4); ctx.fill();
    ctx.fillStyle = '#9cc3c0';
    roundRect(ctx, x + w - 16, y + h - 6, 13, 9, 4); ctx.fill();
  },

  bookshelf(ctx) {
    const x = 6, y = 36, w = 34, h = 94;
    ctx.fillStyle = 'rgba(40,25,20,0.2)'; ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = WOOD_D; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = WOOD; ctx.fillRect(x - 2, y - 3, w + 4, 4);
    const cols = ['#a7483a', '#3f6e78', '#d6a444', '#6d5a8a', '#4f7a4a', '#c97a54', '#2f4a6a', '#e0c08a'];
    const r = rng(11);
    for (let s = 0; s < 4; s++) {
      const sy = y + 4 + s * 22;
      let bx = x + 3;
      while (bx < x + w - 4) {
        const bw = 3 + r() * 3.2, bh = 13 + r() * 5;
        if (r() < 0.12 && bx < x + w - 10) { // a leaning book
          ctx.save(); ctx.translate(bx, sy + 19); ctx.rotate(-0.3);
          ctx.fillStyle = cols[Math.floor(r() * cols.length)]; ctx.fillRect(0, -bh, bw, bh); ctx.restore();
          bx += bw + 4; continue;
        }
        ctx.fillStyle = cols[Math.floor(r() * cols.length)];
        ctx.fillRect(bx, sy + 19 - bh, bw, bh);
        ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(bx, sy + 22 - bh, bw, 1);
        bx += bw + 0.6;
      }
      ctx.fillStyle = WOOD_L; ctx.fillRect(x + 1, sy + 19, w - 2, 2.5);
    }
  },

  fireplace(ctx, t, env) {
    const x = 44, y = 84, w = 34;
    ctx.fillStyle = '#b9aa98'; ctx.fillRect(x, y + 4, w, FLOOR - y - 4);
    ctx.fillStyle = '#8f8072'; ctx.fillRect(x, y + 4, w, 3);
    ctx.fillStyle = '#6a3e2c'; ctx.fillRect(x - 4, y, w + 8, 5);
    ctx.fillStyle = '#2b1d1c';
    ctx.beginPath(); ctx.moveTo(x + 6, FLOOR); ctx.lineTo(x + 6, y + 20); ctx.quadraticCurveTo(x + w / 2, y + 10, x + w - 6, y + 20); ctx.lineTo(x + w - 6, FLOOR); ctx.fill();
    drawFlames(ctx, x + w / 2, FLOOR - 2, 9, t, 1);
    ctx.fillStyle = '#4a3324'; ctx.fillRect(x + 8, FLOOR - 4, w - 16, 3);
    // a little clock on the mantel
    circle(ctx, x + 8, y - 4, 4, BRASS); circle(ctx, x + 8, y - 4, 2.8, '#fbf3df');
    env.light(x + w / 2, FLOOR - 12, 90, '#ff9a4a', 0.55 * flicker(t, 3));
  },

  plants(ctx, t) {
    const x = 148, top = 0;
    const sway = Math.sin(t * 0.9) * 1.5;
    ctx.strokeStyle = '#6b4e36'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - 7 + sway, 30); ctx.moveTo(x, top); ctx.lineTo(x + 7 + sway, 30); ctx.stroke();
    ctx.fillStyle = '#c27b4e';
    ctx.beginPath(); ctx.moveTo(x - 10 + sway, 30); ctx.lineTo(x + 10 + sway, 30); ctx.lineTo(x + 7 + sway, 40); ctx.lineTo(x - 7 + sway, 40); ctx.fill();
    ctx.fillStyle = '#a5633e'; ctx.fillRect(x - 10 + sway, 30, 20, 2);
    const leaf = (lx, ly, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(lx, ly, r, r * 0.55, 0.6, 0, Math.PI * 2); ctx.fill(); };
    for (let i = 0; i < 7; i++) leaf(x - 9 + i * 3 + sway, 27 - (i % 3) * 3, 4, i % 2 ? '#6f9a5a' : '#527f48');
    // trailing vines
    for (let v = 0; v < 3; v++) {
      const vx = x - 6 + v * 6 + sway;
      for (let k = 0; k < 6 + v * 2; k++) {
        const ly = 40 + k * 4.5;
        leaf(vx + Math.sin(k * 1.3 + v + t * 1.1) * 2.5, ly, 2.6, k % 2 ? '#5f8f50' : '#7aa765');
      }
    }
    circle(ctx, x + 4 + sway, 24, 1.8, '#e98aa0'); circle(ctx, x - 4 + sway, 22, 1.6, '#f2b6c6');
  },

  rug(ctx) {
    ellipse(ctx, 80, 133, 50, 6.5, '#b85a4a');
    ellipse(ctx, 80, 133, 44, 5, '#e7b26a');
    ellipse(ctx, 80, 133, 36, 3.8, '#3f6e78');
    ellipse(ctx, 80, 133, 26, 2.6, '#e9d7b4');
    ctx.strokeStyle = '#f3e4c8'; ctx.lineWidth = 0.7;
    for (let x = 32; x < 130; x += 3) { ctx.beginPath(); ctx.moveTo(x, 133); ctx.lineTo(x + (x < 80 ? -2 : 2), 133); ctx.stroke(); }
  },

  bed(ctx, t, env) {
    const x = 102, w = 66;
    // headboard
    ctx.fillStyle = WOOD_D; roundRect(ctx, x + w - 8, 86, 10, 46, 4); ctx.fill();
    ctx.fillStyle = WOOD; roundRect(ctx, x + w - 6, 88, 6, 40, 3); ctx.fill();
    circle(ctx, x + w - 3, 85, 3.5, WOOD_L);
    // footboard
    ctx.fillStyle = WOOD_D; roundRect(ctx, x - 2, 104, 7, 28, 3); ctx.fill();
    circle(ctx, x + 1.5, 103, 3, WOOD_L);
    // mattress
    ctx.fillStyle = '#f7efe1'; roundRect(ctx, x + 3, 108, w - 8, 12, 4); ctx.fill();
    // pillow
    ctx.fillStyle = '#ffffff'; roundRect(ctx, x + w - 24, 101, 17, 10, 5); ctx.fill();
    ctx.fillStyle = 'rgba(180,170,160,0.35)'; roundRect(ctx, x + w - 22, 108, 14, 3, 2); ctx.fill();
    // quilt (patchwork)
    const qc = env.quilt || ['#d8735e', '#e9b36b', '#6f9aa0', '#f1dcc0'];
    ctx.save();
    roundRect(ctx, x + 2, 109, w - 26, 20, 5); ctx.clip();
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = qc[(i + j) % qc.length]; ctx.fillRect(x + 2 + i * 6, 109 + j * 7, 6, 7); }
    ctx.fillStyle = 'rgba(60,30,30,0.12)'; ctx.fillRect(x + 2, 124, w, 6);
    ctx.restore();
    ctx.fillStyle = WOOD_D; ctx.fillRect(x + 3, 128, 3, 6); ctx.fillRect(x + w - 8, 128, 3, 6);
  },

  lamp(ctx, t, env) {
    const x = 60, sway = Math.sin(t * 0.8) * 0.8;
    ctx.strokeStyle = '#3d2c26'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sway, 24); ctx.stroke();
    const f = flicker(t, 1.3);
    circle(ctx, x + sway, 36, 5, rgba('#fff3c4', 0.9));
    ctx.fillStyle = BRASS;
    ctx.beginPath(); ctx.moveTo(x - 4 + sway, 24); ctx.lineTo(x + 4 + sway, 24); ctx.lineTo(x + 13 + sway, 36); ctx.lineTo(x - 13 + sway, 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a77a2f'; ctx.fillRect(x - 13 + sway, 35, 26, 2);
    env.light(x + sway, 40, 120, '#ffc778', 0.62 * f);
    env.lit = true;
  },
};

export function drawFlames(ctx, x, y, s, t, a = 1) {
  const f = flicker(t, x);
  const layers = [['#ff6a2a', 1], ['#ffb03a', 0.72], ['#fff0b0', 0.4]];
  for (const [c, k] of layers) {
    ctx.fillStyle = rgba(c, a);
    ctx.beginPath();
    const hh = s * 2.1 * k * f;
    ctx.moveTo(x - s * k, y);
    ctx.bezierCurveTo(x - s * k, y - hh * 0.5, x - s * 0.3 * k + Math.sin(t * 9) * 1.5, y - hh * 0.8, x + Math.sin(t * 6 + x) * 2, y - hh);
    ctx.bezierCurveTo(x + s * 0.3 * k, y - hh * 0.7, x + s * k, y - hh * 0.5, x + s * k, y);
    ctx.closePath(); ctx.fill();
  }
}

// Order matters: back-to-front.
const ORDER = ['windowseat', 'bookshelf', 'fireplace', 'plants', 'rug', 'bed', 'lamp'];

export function drawRoomInterior(ctx, room, slotIndex, slot, t, env) {
  const stone = room.items.includes('stone');
  drawWalls(ctx, stone, slotIndex);
  if (room.ember) drawEmberCracks(ctx, t);
  // the Seaward Corner's own porthole
  if (slot.tags.includes('seaview') && !room.items.includes('windowseat')) drawPorthole(ctx, 104, 50, 17, t, env.P);
  drawFloor(ctx);
  // brass room plaque
  ctx.fillStyle = '#6b4a34'; roundRect(ctx, 70, 5, 34, 13, 6); ctx.fill();
  ctx.fillStyle = BRASS; roundRect(ctx, 71.5, 6.5, 31, 10, 5); ctx.fill();
  if (env.script) drawScript(ctx, slot.numeral, 87, 14.6, 8, '#5a3a22', { flourish: false, nib: 0.12 });
  else {
    ctx.fillStyle = '#5a3a22'; ctx.font = '600 9px "Cormorant Garamond", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(slot.numeral, 87, 14.6);
  }
  for (const id of ORDER) if (room.items.includes(id) && ITEMS[id]) ITEMS[id](ctx, t, env);
}

function drawPorthole(ctx, x, y, r, t, P) {
  circle(ctx, x, y, r + 4, '#c9a25a');
  circle(ctx, x, y, r + 2, '#8c6a36');
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, rgba(P.mid)); g.addColorStop(0.55, rgba(P.low)); g.addColorStop(0.56, rgba(P.sea1)); g.addColorStop(1, rgba(P.sea2));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.strokeStyle = rgba(P.seaLine, 0.55); ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) { const o = (t * 5 + i * 7) % 12; ctx.beginPath(); ctx.moveTo(x - r + o, y + 5 + i * 4); ctx.lineTo(x - r + o + 5, y + 5 + i * 4); ctx.moveTo(x + o - 4, y + 7 + i * 4); ctx.lineTo(x + o + 1, y + 7 + i * 4); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r - 3, -2.4, -1.4); ctx.stroke();
  for (let a = 0; a < 8; a++) circle(ctx, x + Math.cos(a * 0.785) * (r + 2), y + Math.sin(a * 0.785) * (r + 2), 1, '#f0d48a');
}

function drawEmberCracks(ctx, t) {
  const p = 0.55 + 0.25 * Math.sin(t * 1.6);
  ctx.strokeStyle = rgba('#ff8a3a', p); ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  const cracks = [[[20, 30], [28, 44], [24, 58], [34, 70]], [[140, 20], [132, 36], [142, 50]], [[96, 90], [104, 100], [98, 114]], [[60, 60], [70, 66], [66, 80]]];
  for (const c of cracks) { ctx.beginPath(); ctx.moveTo(c[0][0], c[0][1]); for (const q of c.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke(); }
  // heat shimmer
  ctx.strokeStyle = rgba('#ffcf9a', 0.25); ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 30 + i * 36, ph = (t * 0.5 + i * 0.27) % 1;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) { const y = FLOOR - ph * 60 - k * 3; const xx = x + Math.sin(k * 0.9 + t * 3 + i) * 2.5; k ? ctx.lineTo(xx, y) : ctx.moveTo(xx, y); }
    ctx.stroke();
  }
}

export function drawUnbuilt(ctx, t, slotIndex) {
  ctx.fillStyle = '#3c3342'; ctx.fillRect(0, 0, RW, RH);
  const g = ctx.createLinearGradient(0, 0, 0, RH);
  g.addColorStop(0, 'rgba(20,12,30,0.5)'); g.addColorStop(1, 'rgba(90,70,80,0.2)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, RW, RH);
  // studs & beams
  ctx.fillStyle = '#8a6a4c';
  for (let x = 14; x < RW; x += 36) ctx.fillRect(x, 0, 6, FLOOR);
  ctx.fillStyle = '#9d7a58'; ctx.fillRect(0, 40, RW, 5);
  ctx.fillStyle = '#6f5038'; ctx.fillRect(0, FLOOR, RW, RH - FLOOR);
  // diagonal brace
  ctx.save(); ctx.translate(20, FLOOR); ctx.rotate(-0.55); ctx.fillStyle = '#7d5d42'; ctx.fillRect(0, -3, 120, 6); ctx.restore();
  // dust sheet draped over a sawhorse
  ctx.fillStyle = '#e8dfcf';
  ctx.beginPath(); ctx.moveTo(96, FLOOR); ctx.quadraticCurveTo(100, 96, 122, 92); ctx.quadraticCurveTo(146, 90, 156, 100); ctx.quadraticCurveTo(164, 112, 160, FLOOR); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,100,90,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(112, 98); ctx.quadraticCurveTo(116, 112, 112, FLOOR); ctx.moveTo(136, 94); ctx.quadraticCurveTo(142, 112, 138, FLOOR); ctx.stroke();
  // ladder
  ctx.strokeStyle = '#b48d63'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(48, FLOOR); ctx.lineTo(62, 30); ctx.moveTo(66, FLOOR); ctx.lineTo(78, 30); ctx.stroke();
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) { const yy = FLOOR - 14 - k * 15; const off = (FLOOR - yy) * 0.14; ctx.beginPath(); ctx.moveTo(48 + off, yy); ctx.lineTo(66 + off * 0.9, yy); ctx.stroke(); }
  // paint pot
  ctx.fillStyle = '#5d7f86'; ctx.fillRect(28, FLOOR - 10, 12, 10); ellipse(ctx, 34, FLOOR - 10, 6, 2, '#e8b25e');
}

// A furniture icon (for the furnishing panel), drawn into a small canvas.
const ICON_BOX = {
  bed: [96, 78, 80, 60], lamp: [40, 0, 40, 52], bookshelf: [0, 30, 46, 104], rug: [26, 122, 108, 20],
  plants: [128, 0, 40, 80], windowseat: [62, 14, 82, 92], fireplace: [36, 72, 50, 58], stone: [0, 0, 60, 56],
};
const ICON_PALETTE = { mid: '#8fc4dc', low: '#eef1e2', sea1: '#9ad3d0', sea2: '#226e80', seaLine: '#ffffff', stars: 0 };

export function drawItemIcon(canvas, id, t = 2) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = canvas.clientWidth || 56, ch = canvas.clientHeight || 56;
  canvas.width = cw * dpr; canvas.height = ch * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const [bx, by, bw, bh] = ICON_BOX[id];
  const s = Math.min((cw - 6) / bw, (ch - 6) / bh);
  ctx.translate(cw / 2 - (bx + bw / 2) * s, ch / 2 - (by + bh / 2) * s);
  ctx.scale(s, s);
  const env = { P: ICON_PALETTE, light() {}, quilt: null };
  if (id === 'stone') {
    ctx.save(); roundRect(ctx, 0, 0, 60, 56, 8); ctx.clip(); drawWalls(ctx, true, 3); ctx.restore();
    return;
  }
  ITEMS[id](ctx, t, env);
}

export const shadeColor = shade;
