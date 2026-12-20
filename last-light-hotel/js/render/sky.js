// Sky, sun/moon, stars, clouds, distant headlands, sea and gulls. Palette-driven per phase.
import { WORLD } from '../data/hotel.js';
import { mix, rgba, lerp, rng, ellipse, circle, glow } from './util.js';

const H = WORLD.horizon;

export const PALETTES = {
  dawn: {
    top: '#3a4577', mid: '#b88fae', low: '#f6caa4', glow: '#ffd7a6',
    sea1: '#e2b2a8', sea2: '#4a6888', seaLine: '#fff0dc',
    cloud: '#fbd9c9', cloudShade: '#a98cb0', far: '#8f7f9e', farNear: '#a58ea6',
    tint: [236, 168, 176, 0.13], stars: 0.35, lights: 0.45,
    sunX: 1500, sunY: 520, sunR: 34, sunA: 0, sunGlow: 0.75, glowX: 1500, glowY: 470, moonA: 0.25, moonX: 260, moonY: 150,
  },
  day: {
    top: '#4a8fc0', mid: '#8fc4dc', low: '#eef1e2', glow: '#fff7de',
    sea1: '#9ad3d0', sea2: '#226e80', seaLine: '#ffffff',
    cloud: '#ffffff', cloudShade: '#bdd5e2', far: '#7aa3ad', farNear: '#8fb4b6',
    tint: [255, 250, 240, 0], stars: 0, lights: 0.0,
    sunX: 560, sunY: 70, sunR: 30, sunA: 0.9, sunGlow: 0.55, glowX: 560, glowY: 70, moonA: 0, moonX: 260, moonY: 150,
  },
  golden: {
    top: '#4f74ad', mid: '#dcb08e', low: '#f8d796', glow: '#ffe2a0',
    sea1: '#efc68f', sea2: '#2c5e72', seaLine: '#fff1cf',
    cloud: '#fff0d6', cloudShade: '#c9a0a0', far: '#8a8e9e', farNear: '#a39a9c',
    tint: [255, 196, 120, 0.12], stars: 0, lights: 0.45,
    sunX: 420, sunY: 330, sunR: 34, sunA: 1, sunGlow: 0.8, glowX: 420, glowY: 330, moonA: 0, moonX: 260, moonY: 150,
  },
  sunset: {
    top: '#2e3268', mid: '#c76a7c', low: '#f7a858', glow: '#ffcd78',
    sea1: '#f2a468', sea2: '#363b6a', seaLine: '#ffdca4',
    cloud: '#ffb48c', cloudShade: '#8a5786', far: '#5e4064', farNear: '#734b6c',
    tint: [246, 128, 96, 0.2], stars: 0.15, lights: 0.8,
    sunX: 330, sunY: 462, sunR: 42, sunA: 1, sunGlow: 1, glowX: 330, glowY: 462, moonA: 0.1, moonX: 1100, moonY: 120,
  },
  night: {
    top: '#060c22', mid: '#14244c', low: '#2d4571', glow: '#7b93c4',
    sea1: '#2f4a76', sea2: '#071229', seaLine: '#a9bfe6',
    cloud: '#34486f', cloudShade: '#1b2647', far: '#101b38', farNear: '#16223f',
    tint: [12, 22, 60, 0.6], stars: 1, lights: 1,
    sunX: 330, sunY: 600, sunR: 42, sunA: 0, sunGlow: 0, glowX: 520, glowY: 150, moonA: 1, moonX: 520, moonY: 150,
  },
};

export function lerpPalette(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    const va = a[k], vb = b[k];
    if (typeof va === 'number') out[k] = lerp(va, vb, t);
    else if (Array.isArray(vb)) out[k] = vb.map((v, i) => lerp(va[i], v, t)); // numeric arrays (tint)
    else out[k] = mix(va, vb, t); // colours: hex strings or [r,g,b] from an earlier blend
  }
  return out;
}

// ----- static scenery generated once -----
const R = rng(42);
const STARS = Array.from({ length: 260 }, () => ({
  x: -900 + R() * 3600, y: -700 + Math.pow(R(), 1.3) * 1120, r: 0.5 + Math.pow(R(), 3) * 1.8, p: R() * 6.28, s: 0.6 + R() * 2,
}));
const CLOUDS = Array.from({ length: 9 }, (_, i) => {
  const puffs = Array.from({ length: 5 + Math.floor(R() * 4) }, (_, j) => ({ dx: (j - 3) * (22 + R() * 14), dy: -R() * 22, r: 22 + R() * 26 }));
  return { x: -700 + i * 380 + R() * 140, y: 40 + R() * 260, s: 0.6 + R() * 0.9, v: 4 + R() * 6, puffs };
});
const GULLS = Array.from({ length: 4 }, () => ({ x: R() * 1600, y: 140 + R() * 220, v: 18 + R() * 16, p: R() * 6, s: 0.8 + R() * 0.5 }));

export function drawSky(ctx, P, t, view) {
  const x0 = view.x0 - 50, x1 = view.x1 + 50;
  // gradient sky
  const g = ctx.createLinearGradient(0, -260, 0, H);
  g.addColorStop(0, rgba(P.top));
  g.addColorStop(0.55, rgba(P.mid));
  g.addColorStop(1, rgba(P.low));
  ctx.fillStyle = g;
  ctx.fillRect(x0, Math.min(view.y0 - 50, -300), x1 - x0, H - Math.min(view.y0 - 50, -300) + 2);

  // stars
  if (P.stars > 0.01) {
    for (const s of STARS) {
      if (s.y > H - 10) continue;
      const fade = Math.min(1, (H - s.y) / 220);
      const a = P.stars * fade * (0.55 + 0.45 * Math.sin(t * s.s + s.p));
      circle(ctx, s.x, s.y, s.r, rgba('#fff7e6', a));
      if (s.r > 1.6) glow(ctx, s.x, s.y, s.r * 5, '#cfe0ff', a * 0.25);
    }
  }

  // big atmospheric glow around the sun
  glow(ctx, P.glowX, P.glowY, 640, P.glow, 0.55 * P.sunGlow);

  // moon
  if (P.moonA > 0.01) {
    glow(ctx, P.moonX, P.moonY, 140, '#cfdcff', 0.25 * P.moonA);
    circle(ctx, P.moonX, P.moonY, 22, rgba('#f6f0dc', P.moonA));
    circle(ctx, P.moonX + 7, P.moonY - 4, 22, rgba(P.mid, 0.0));
    circle(ctx, P.moonX - 7, P.moonY + 5, 4, rgba('#d9d0b8', 0.6 * P.moonA));
    circle(ctx, P.moonX + 6, P.moonY - 7, 3, rgba('#d9d0b8', 0.5 * P.moonA));
    circle(ctx, P.moonX + 3, P.moonY + 9, 2.4, rgba('#d9d0b8', 0.5 * P.moonA));
  }

  // sun (clipped by the horizon)
  if (P.sunA > 0.01) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, -2000, x1 - x0, 2000 + H); ctx.clip();
    glow(ctx, P.sunX, P.sunY, P.sunR * 3.2, '#fff1c4', 0.6 * P.sunA);
    const sg = ctx.createRadialGradient(P.sunX - P.sunR * 0.3, P.sunY - P.sunR * 0.3, 2, P.sunX, P.sunY, P.sunR);
    sg.addColorStop(0, rgba('#fffbe8', P.sunA));
    sg.addColorStop(1, rgba(mix('#ffd98a', P.glow, 0.5), P.sunA));
    circle(ctx, P.sunX, P.sunY, P.sunR, sg);
    ctx.restore();
  }

  // clouds (drifting, wrapped)
  for (const c of CLOUDS) {
    const span = 3000;
    const cx = ((c.x + t * c.v + 900) % span + span) % span - 900;
    drawCloud(ctx, cx, c.y, c.s, c.puffs, P);
  }

  // far headlands on the horizon
  drawHeadlands(ctx, P);

  // gulls by day
  const gullA = 1 - P.stars;
  if (gullA > 0.2) {
    ctx.strokeStyle = rgba(mix(P.far, '#2a2a3a', 0.6), 0.75 * gullA);
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (const gl of GULLS) {
      const gx = ((gl.x + t * gl.v) % 2400) - 500;
      const gy = gl.y + Math.sin(t * 0.6 + gl.p) * 12;
      const f = Math.sin(t * 5 * gl.s + gl.p) * 4;
      ctx.beginPath();
      ctx.moveTo(gx - 9 * gl.s, gy - f * 0.6);
      ctx.quadraticCurveTo(gx - 4 * gl.s, gy - 5 * gl.s - f, gx, gy);
      ctx.quadraticCurveTo(gx + 4 * gl.s, gy - 5 * gl.s - f, gx + 9 * gl.s, gy - f * 0.6);
      ctx.stroke();
    }
  }
}

function drawCloud(ctx, x, y, s, puffs, P) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s * 0.8);
  for (const p of puffs) circle(ctx, p.dx + 3, p.dy + 8, p.r, rgba(P.cloudShade, 0.55));
  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.dx - p.r * 0.3, p.dy - p.r * 0.5, 2, p.dx, p.dy, p.r);
    g.addColorStop(0, rgba(P.cloud, 0.95));
    g.addColorStop(1, rgba(mix(P.cloud, P.cloudShade, 0.45), 0.85));
    circle(ctx, p.dx, p.dy, p.r, g);
  }
  ctx.restore();
}

function drawHeadlands(ctx, P) {
  ctx.fillStyle = rgba(mix(P.far, P.low, 0.45));
  ctx.beginPath();
  ctx.moveTo(-1200, H + 1);
  ctx.bezierCurveTo(-900, H - 30, -620, H - 52, -420, H - 22);
  ctx.bezierCurveTo(-300, H - 8, -220, H - 14, -120, H - 6);
  ctx.lineTo(-60, H + 1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(mix(P.farNear, P.low, 0.25));
  ctx.beginPath();
  ctx.moveTo(40, H + 1);
  ctx.bezierCurveTo(70, H - 20, 110, H - 26, 140, H - 12);
  ctx.bezierCurveTo(160, H - 6, 175, H - 6, 190, H + 1);
  ctx.closePath(); ctx.fill();
  // a lonely sea stack
  ctx.fillStyle = rgba(mix(P.farNear, P.low, 0.1));
  ctx.beginPath();
  ctx.moveTo(470, H + 2); ctx.lineTo(474, H - 18); ctx.quadraticCurveTo(482, H - 26, 490, H - 17); ctx.lineTo(495, H + 2);
  ctx.closePath(); ctx.fill();
}

export function drawSea(ctx, P, t, view) {
  const x0 = view.x0 - 50, x1 = view.x1 + 50;
  const g = ctx.createLinearGradient(0, H, 0, H + 520);
  g.addColorStop(0, rgba(P.sea1));
  g.addColorStop(0.25, rgba(mix(P.sea1, P.sea2, 0.55)));
  g.addColorStop(1, rgba(P.sea2));
  ctx.fillStyle = g;
  ctx.fillRect(x0, H, x1 - x0, Math.max(view.y1, H + 600) - H + 50);

  // horizon haze line
  ctx.fillStyle = rgba(P.low, 0.5);
  ctx.fillRect(x0, H, x1 - x0, 2);

  // wave highlights: rows that widen toward the viewer
  ctx.lineCap = 'round';
  const rows = 34;
  for (let i = 0; i < rows; i++) {
    const d = i / rows;
    const y = H + 4 + Math.pow(d, 1.7) * 470;
    const amp = 0.6 + d * 3.2;
    const len = 6 + d * 34;
    const gap = 26 + d * 120;
    const speed = (i % 2 ? 1 : -1) * (5 + d * 14);
    ctx.strokeStyle = rgba(P.seaLine, 0.1 + 0.22 * (1 - d * 0.6));
    ctx.lineWidth = 0.8 + d * 1.8;
    const off = ((t * speed + i * 57) % gap + gap) % gap;
    ctx.beginPath();
    for (let x = x0 - gap + off; x < x1; x += gap) {
      const yy = y + Math.sin(t * 1.3 + x * 0.02 + i) * amp;
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + len / 2, yy - amp, x + len, yy);
    }
    ctx.stroke();
  }

  // sun / moon reflection column
  const refl = (cx, a, col, wide) => {
    if (a < 0.02) return;
    for (let i = 0; i < 40; i++) {
      const d = i / 40;
      const y = H + 3 + Math.pow(d, 1.5) * 420;
      const w = wide * (0.35 + d * 1.4) * (0.6 + 0.4 * Math.sin(t * 2.1 + i * 1.7));
      const jitter = Math.sin(t * 1.7 + i * 2.3) * (4 + d * 18);
      ctx.fillStyle = rgba(col, a * (1 - d * 0.75) * (0.5 + 0.5 * Math.sin(t * 3 + i)));
      ctx.fillRect(cx - w / 2 + jitter, y, w, 1.2 + d * 3);
    }
  };
  refl(P.sunX, P.sunA * (P.sunY > H - 200 ? 0.9 : 0.35), '#fff0c0', 70);
  refl(P.moonX, P.moonA * 0.7, '#e6ecff', 34);
}
