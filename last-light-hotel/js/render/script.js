// "Vellish": an invented hanging script. Letters hang from a headline that runs along
// each word, and are drawn with a broad-nib effect (one stroke repeated along a slanted nib).
// Glyphs are generated deterministically from the Latin letter they stand for.
import { rng, smoothPath, circle } from './util.js';

const TOP = -0.8; // headline height, in em
const cache = new Map();

function glyph(ch) {
  const key = ch.toUpperCase();
  if (cache.has(key)) return cache.get(key);
  const r = rng(key.charCodeAt(0) * 2654435761 + 977);
  r(); r();
  const type = [0, 1, 2, 3, 4, 6, 0, 1, 3, 4, 6, 5][Math.floor(r() * 12)];
  const w = 0.44 + r() * 0.26;
  const j = () => (r() - 0.5) * 0.07;
  const strokes = [];
  switch (type) {
    case 0: strokes.push([[w * 0.3, TOP], [w * 0.3 + j(), -0.22], [w * 0.55, 0.02], [w * 0.88, -0.24], [w * 0.62, -0.46], [w * 0.3, -0.36]]); break;
    case 1: strokes.push([[w * 0.72, TOP], [w * 0.66, -0.36], [w * 0.3, -0.04 + j()], [w * 0.08, -0.3], [w * 0.4, -0.47], [w * 0.76, -0.12], [w * 0.95, 0.04]]); break;
    case 2: strokes.push([[w * 0.5, TOP], [w * 0.52, -0.12], [w * 0.44 + j(), 0.28], [w * 0.18, 0.36], [w * 0.04, 0.2]]); strokes.push([[w * 0.5, -0.42], [w * 0.86, -0.5 + j()]]); break;
    case 3: strokes.push([[w * 0.08, TOP], [w * 0.14, -0.28], [w * 0.34, -0.03], [w * 0.5, -0.38 + j()], [w * 0.66, -0.03], [w * 0.86, -0.3], [w * 0.9, TOP]]); break;
    case 4: strokes.push([[w * 0.52, TOP], [w * 0.5, -0.5], [w * 0.82, -0.3 + j()], [w * 0.6, -0.02], [w * 0.24, -0.16], [w * 0.3, -0.44], [w * 0.56, -0.36]]); break;
    case 5: strokes.push([[w * 0.38, TOP - 0.34], [w * 0.4, -0.1 + j()], [w * 0.62, 0.02], [w * 0.86, -0.14]]); strokes.push([[w * 0.4, TOP - 0.34], [w * 0.75, TOP - 0.2]]); break;
    default: strokes.push([[w * 0.2, TOP], [w * 0.16, -0.5], [w * 0.42, -0.28 + j()], [w * 0.2, -0.04], [w * 0.62, 0.02], [w * 0.84, -0.26], [w * 0.78, TOP]]); break;
  }
  const marks = [];
  const m = r();
  if (m < 0.3) marks.push({ dot: [w * (0.35 + r() * 0.3), TOP - 0.24] });
  else if (m < 0.45) marks.push({ tick: [[w * 0.3, TOP - 0.06], [w * 0.62, TOP - 0.3]] });
  if (r() < 0.16) marks.push({ dot: [w * 0.5, 0.26] });
  const g = { w, strokes, marks };
  cache.set(key, g);
  return g;
}

const GAP = 0.05, SPACE = 0.5;

export function scriptWidth(text, size) {
  let x = 0;
  for (const ch of text) x += ch === ' ' ? SPACE : glyph(ch).w + GAP;
  return x * size;
}

function nib(ctx, size, nibFrac, draw) {
  const steps = 5;
  const n = size * nibFrac;
  for (let k = 0; k <= steps; k++) {
    const o = (k / steps - 0.5) * n;
    ctx.save(); ctx.translate(o * 0.75, -o * 0.66); draw(); ctx.restore();
  }
}

// Draw `text` in Vellish. y is the baseline; align 'center' or 'left'.
export function drawScript(ctx, text, x, y, size, color, { align = 'center', nib: nibFrac = 0.14, flourish = true, alpha = 1 } = {}) {
  const width = scriptWidth(text, size);
  let cx = align === 'center' ? x - width / 2 : x;
  const words = [];
  let cur = null;
  for (const ch of text) {
    if (ch === ' ') { cur = null; cx += SPACE * size; continue; }
    if (!cur) { cur = { x0: cx, glyphs: [] }; words.push(cur); }
    const g = glyph(ch);
    cur.glyphs.push({ g, ox: cx });
    cx += (g.w + GAP) * size;
    cur.x1 = cx - GAP * size;
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.5, size * 0.03);
  nib(ctx, size, nibFrac, () => {
    for (const wd of words) {
      // the headline every letter hangs from
      ctx.beginPath();
      ctx.moveTo(wd.x0 - size * 0.04, y + TOP * size);
      ctx.lineTo(wd.x1 + size * 0.06, y + TOP * size);
      ctx.stroke();
      for (const { g, ox } of wd.glyphs) {
        for (const s of g.strokes) {
          ctx.beginPath();
          smoothPath(ctx, s.map((p) => [ox + p[0] * size, y + p[1] * size]));
          ctx.stroke();
        }
      }
    }
  });
  for (const wd of words) for (const { g, ox } of wd.glyphs) for (const mk of g.marks) {
    if (mk.dot) circle(ctx, ox + mk.dot[0] * size, y + mk.dot[1] * size, size * 0.06, color);
    if (mk.tick) {
      ctx.lineWidth = size * 0.06;
      ctx.beginPath(); ctx.moveTo(ox + mk.tick[0][0] * size, y + mk.tick[0][1] * size); ctx.lineTo(ox + mk.tick[1][0] * size, y + mk.tick[1][1] * size); ctx.stroke();
    }
  }
  if (flourish && words.length) {
    const sx = words[0].x0, ex = words[words.length - 1].x1;
    ctx.lineWidth = size * 0.035;
    ctx.beginPath();
    ctx.moveTo(sx, y + size * 0.42);
    ctx.bezierCurveTo(sx + (ex - sx) * 0.35, y + size * 0.6, sx + (ex - sx) * 0.65, y + size * 0.24, ex, y + size * 0.44);
    ctx.stroke();
    circle(ctx, ex + size * 0.08, y + size * 0.42, size * 0.05, color);
  }
  ctx.restore();
}

// One floating letter (the Speaker's drifting glyphs).
export function drawGlyph(ctx, ch, x, y, size, color) {
  const g = glyph(ch);
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.5, size * 0.09); ctx.lineCap = 'round';
  const ox = x - (g.w / 2) * size;
  ctx.beginPath(); ctx.moveTo(ox, y + TOP * size); ctx.lineTo(ox + g.w * size, y + TOP * size); ctx.stroke();
  for (const s of g.strokes) { ctx.beginPath(); smoothPath(ctx, s.map((p) => [ox + p[0] * size, y + p[1] * size])); ctx.stroke(); }
  ctx.restore();
}
