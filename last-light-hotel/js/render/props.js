// Keepsakes and dishes, drawn centred on (cx, cy) at a given size.
import { rgba, shade, roundRect, ellipse, circle, flicker, glow } from './util.js';
import { drawScript } from './script.js';

export function drawKeepsake(ctx, kind, cx, cy, size, t, { light } = {}) {
  const s = size / 100;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (kind === 'lens') {
    // stand
    ctx.fillStyle = '#7a5a2e'; roundRect(ctx, -26, 40, 52, 10, 4); ctx.fill();
    ctx.fillStyle = '#a57a3a'; ctx.fillRect(-4, 26, 8, 16);
    // brass ring
    const rg = ctx.createLinearGradient(-44, -44, 44, 44);
    rg.addColorStop(0, '#f3d27e'); rg.addColorStop(0.5, '#b8862f'); rg.addColorStop(1, '#f0c96a');
    circle(ctx, 0, -6, 42, rg);
    // glass
    const gg = ctx.createRadialGradient(-10, -18, 2, 0, -6, 34);
    gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.5, '#cdeef0'); gg.addColorStop(1, '#7fb9c4');
    circle(ctx, 0, -6, 34, gg);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
    for (let r = 6; r < 34; r += 6) { ctx.beginPath(); ctx.arc(0, -6, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(70,130,140,0.35)'; ctx.lineWidth = 1;
    for (let r = 9; r < 34; r += 6) { ctx.beginPath(); ctx.arc(0, -6, r, 0, Math.PI * 2); ctx.stroke(); }
    // rotating glint
    const a = t * 0.8;
    ctx.save(); ctx.beginPath(); ctx.arc(0, -6, 34, 0, Math.PI * 2); ctx.clip();
    ctx.rotate(a);
    const lg = ctx.createLinearGradient(-40, 0, 40, 0);
    lg.addColorStop(0.35, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.7)'); lg.addColorStop(0.65, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.fillRect(-40, -50, 80, 90);
    ctx.restore();
    for (let i = 0; i < 8; i++) circle(ctx, Math.cos(i * 0.785) * 38, -6 + Math.sin(i * 0.785) * 38, 2, '#fff1c4');
  } else if (kind === 'ember') {
    const f = flicker(t, 4);
    glow(ctx, 0, 4, 70, '#ff8a3a', 0.45 * f);
    // iron dish
    ellipse(ctx, 0, 30, 44, 10, '#2e2427');
    ellipse(ctx, 0, 26, 40, 8, '#4a3a3a');
    // the ember
    const eg = ctx.createRadialGradient(-6, -2, 2, 0, 8, 30);
    eg.addColorStop(0, '#fff3c0'); eg.addColorStop(0.35, '#ffb347'); eg.addColorStop(0.75, '#e0542a'); eg.addColorStop(1, '#7a2318');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(-26, 24); ctx.quadraticCurveTo(-30, 4, -14, -8); ctx.quadraticCurveTo(-2, -20, 12, -10); ctx.quadraticCurveTo(30, 0, 26, 24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba('#ffe7a0', 0.6 * f); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(-4, 4); ctx.lineTo(6, 12); ctx.moveTo(2, -4); ctx.lineTo(10, 6); ctx.stroke();
    // sparks
    for (let k = 0; k < 6; k++) {
      const ph = (t * 0.5 + k / 6) % 1;
      circle(ctx, Math.sin(k * 2.1 + ph * 5) * 16, -10 - ph * 60, 2.2 * (1 - ph), rgba('#ffcf70', 1 - ph));
    }
  } else if (kind === 'alphabet') {
    // a strip of linen with rolled ends
    ctx.fillStyle = 'rgba(40,25,20,0.2)'; roundRect(ctx, -44, -36, 92, 80, 6); ctx.fill();
    ctx.fillStyle = '#f4e9d2'; roundRect(ctx, -46, -40, 92, 80, 4); ctx.fill();
    ctx.fillStyle = '#e4d3b0'; roundRect(ctx, -50, -44, 100, 10, 5); ctx.fill(); roundRect(ctx, -50, 34, 100, 10, 5); ctx.fill();
    ctx.fillStyle = '#c8a46a'; circle(ctx, -50, -39, 5); ctx.fill(); circle(ctx, 50, -39, 5); ctx.fill(); circle(ctx, -50, 39, 5); ctx.fill(); circle(ctx, 50, 39, 5); ctx.fill();
    drawScript(ctx, 'AUMEREL VEL', 0, -12, 13, '#3a2a40', { flourish: false });
    drawScript(ctx, 'SORIN TAL', 0, 8, 13, '#3a2a40', { flourish: false });
    drawScript(ctx, 'YSOLDE', 0, 28, 11, '#9a3a4a', { flourish: true });
    ctx.fillStyle = '#b84a5a'; ctx.beginPath(); ctx.moveTo(30, 34); ctx.lineTo(36, 54); ctx.lineTo(40, 48); ctx.lineTo(44, 54); ctx.lineTo(40, 34); ctx.fill();
  } else {
    // generic parcel with ribbon, for guests without custom art
    ctx.fillStyle = '#c98a5a'; roundRect(ctx, -34, -24, 68, 56, 6); ctx.fill();
    ctx.fillStyle = '#b8455a'; ctx.fillRect(-5, -24, 10, 56); ctx.fillRect(-34, 0, 68, 9);
    ctx.beginPath(); ctx.ellipse(-10, -28, 12, 6, -0.4, 0, Math.PI * 2); ctx.ellipse(10, -28, 12, 6, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (light && kind === 'ember') light(cx, cy, size * 0.9, '#ff8a3a', 0.4 * flicker(t, 4));
}

// ---------------- dishes ----------------
export function drawDish(ctx, art, cx, cy, size, t) {
  const s = size / 100;
  const [c1, c2, c3] = art.colors;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ellipse(ctx, 0, 22, 50, 12, 'rgba(40,25,30,0.18)');
  const v = art.vessel;
  if (v === 'plate') {
    ellipse(ctx, 0, 12, 48, 19, '#e9e1d3');
    ellipse(ctx, 0, 10, 46, 18, '#fbf7ef');
    ellipse(ctx, 0, 10, 34, 13, '#f3ede1');
    ctx.strokeStyle = 'rgba(60,110,120,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 10, 41, 16, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (v === 'bowl') {
    ctx.fillStyle = '#e6dccb';
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 14, 0, 0, Math.PI); ctx.lineTo(-40, 0); ctx.bezierCurveTo(-38, 26, 38, 26, 40, 0); ctx.fill();
    ctx.fillStyle = '#3f6e78'; ctx.fillRect(-36, 9, 72, 3);
    ellipse(ctx, 0, 0, 40, 14, '#fbf7ef');
  } else if (v === 'glass') {
    ctx.fillStyle = 'rgba(220,240,240,0.6)';
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.quadraticCurveTo(-24, 14, 0, 16); ctx.quadraticCurveTo(24, 14, 26, -8); ctx.fill();
    ctx.fillStyle = 'rgba(200,225,230,0.8)'; ctx.fillRect(-2, 16, 4, 10); ellipse(ctx, 0, 26, 14, 4, 'rgba(200,225,230,0.9)');
  } else if (v === 'board') {
    ctx.fillStyle = '#9a6a44'; roundRect(ctx, -46, 4, 92, 16, 6); ctx.fill();
    ctx.fillStyle = '#b8835a'; roundRect(ctx, -46, 2, 92, 14, 6); ctx.fill();
    circle(ctx, 50, 9, 5, '#9a6a44');
  }
  FOOD[art.food]?.(ctx, c1, c2, c3, t);
  ctx.restore();
}

const steam = (ctx, t, x = 0, y = -12) => {
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    const ph = (t * 0.6 + k * 0.3 + 1) % 1;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
    ctx.beginPath();
    ctx.moveTo(x + k * 12, y);
    ctx.bezierCurveTo(x + k * 12 + 6, y - 10, x + k * 12 - 6, y - 18, x + k * 12 + Math.sin(t + k) * 3, y - 28 - ph * 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

const FOOD = {
  soup(ctx, c1, c2, c3, t) {
    ellipse(ctx, 0, 0, 35, 11, c1);
    ellipse(ctx, -6, -2, 20, 5, rgba(shade(c1, 0.2), 0.7));
    for (const [x, y] of [[-14, 2], [8, -3], [16, 3], [-2, 5]]) ellipse(ctx, x, y, 4, 2.4, c2);
    for (const [x, y] of [[-6, -4], [4, 3], [18, -2]]) circle(ctx, x, y, 1.4, c3);
    ctx.fillStyle = '#7a4a2a'; ctx.save(); ctx.translate(30, -4); ctx.rotate(-0.3); roundRect(ctx, 0, -6, 22, 12, 5); ctx.fill(); ctx.restore();
    steam(ctx, t);
  },
  fish(ctx, c1, c2, c3) {
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(-28, 8); ctx.quadraticCurveTo(-4, -8, 22, 6); ctx.quadraticCurveTo(-4, 20, -28, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, 6); ctx.lineTo(34, -2); ctx.lineTo(32, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,70,0.55)'; ctx.lineWidth = 1.4;
    for (let x = -18; x < 14; x += 7) { ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x + 4, 12); ctx.stroke(); }
    circle(ctx, -20, 6, 1.8, '#222');
    ellipse(ctx, -2, 16, 8, 3, c2); ellipse(ctx, 18, 16, 6, 2.5, c2);
    ctx.strokeStyle = c3; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-30 + k * 4, 18); ctx.lineTo(-26 + k * 4, 12); ctx.stroke(); }
  },
  tart(ctx, c1, c2, c3) {
    ellipse(ctx, 0, 8, 30, 11, shade(c1, -0.15));
    ellipse(ctx, 0, 6, 30, 11, c1);
    ellipse(ctx, 0, 6, 24, 8.5, '#e9cf98');
    for (const [x, y] of [[-12, 4], [0, 2], [12, 6], [-4, 9], [8, 10]]) { ellipse(ctx, x, y, 5, 3, c2); ellipse(ctx, x, y - 1, 3, 1.4, shade(c2, 0.25)); }
    for (const [x, y] of [[-8, 8], [5, 5], [14, 3]]) circle(ctx, x, y, 1.3, c3);
  },
  peppers(ctx, c1, c2, c3) {
    const pep = (x, y, rot, c) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-4, -9, 14, -2); ctx.quadraticCurveTo(18, 2, 14, 4); ctx.quadraticCurveTo(-4, 9, -16, 0); ctx.fill();
      ctx.fillStyle = 'rgba(40,20,20,0.4)'; ellipse(ctx, -2, -1, 5, 2); ctx.fill(); ellipse(ctx, 8, 1, 3, 1.4); ctx.fill();
      ctx.strokeStyle = c3; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-22, -4); ctx.stroke();
      ctx.restore();
    };
    pep(-6, 4, 0.2, c1); pep(8, 10, -0.3, c2); pep(-2, 14, 0.05, c1);
    ctx.strokeStyle = 'rgba(255,150,80,0.45)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-10, -6); ctx.quadraticCurveTo(-6, -16, -12, -24); ctx.moveTo(6, -4); ctx.quadraticCurveTo(10, -14, 4, -22); ctx.stroke();
  },
  sorbet(ctx, c1, c2, c3) {
    circle(ctx, -9, -10, 10, c1); circle(ctx, 9, -10, 10, c2); circle(ctx, 0, -20, 10, c3);
    circle(ctx, -12, -13, 3, 'rgba(255,255,255,0.6)'); circle(ctx, -3, -23, 3, 'rgba(255,255,255,0.6)');
    ctx.fillStyle = '#5f9a5a'; ctx.beginPath(); ctx.ellipse(4, -30, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,235,255,0.9)';
    for (const [x, y] of [[-20, -2], [18, -4], [0, -34]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(0.785); ctx.fillRect(-1.5, -1.5, 3, 3); ctx.restore(); }
  },
  roast(ctx, c1, c2, c3) {
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(-4, 4, 20, 11, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(c1, 0.22); ctx.beginPath(); ctx.ellipse(-8, 0, 12, 5, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(c1, -0.3); ctx.lineWidth = 1.2;
    for (let x = -18; x < 12; x += 6) { ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x + 3, 12); ctx.stroke(); }
    for (const [x, y, c] of [[20, 2, c2], [24, 10, c3], [14, 14, c2], [-24, 14, c3]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(0.6); ctx.fillStyle = c; roundRect(ctx, -6, -2.5, 12, 5, 2.5); ctx.fill(); ctx.restore(); }
    circle(ctx, -10, 16, 2, '#5f8f3e'); circle(ctx, 6, 16, 1.6, '#5f8f3e');
  },
  dumplings(ctx, c1, c2, c3, t) {
    ellipse(ctx, 0, 0, 35, 11, rgba('#f6d7c8', 0.95));
    for (const [x, y] of [[-14, 0], [4, -3], [14, 3], [-2, 5]]) {
      ellipse(ctx, x, y - 2, 8, 6, c2);
      ellipse(ctx, x - 2, y - 4, 3, 1.6, 'rgba(255,255,255,0.7)');
    }
    for (const [x, y] of [[-6, -4], [10, -6], [20, -1], [-20, 4]]) { ctx.fillStyle = c3; ctx.beginPath(); ctx.ellipse(x, y, 3, 1.6, 0.6, 0, Math.PI * 2); ctx.fill(); }
    steam(ctx, t);
  },
  pie(ctx, c1, c2, c3) {
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(18, -6); ctx.lineTo(24, 10); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(18, -6); ctx.lineTo(20, 0); ctx.lineTo(-24, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c3; ctx.beginPath(); ctx.moveTo(-24, 10); ctx.lineTo(20, 0); ctx.lineTo(24, 10); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(c1, -0.3); ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-20 + k * 8, 4 - k * 1.6); ctx.lineTo(-16 + k * 8, 2 - k * 1.6); ctx.stroke(); }
    for (const [x, y] of [[-30, -6], [28, -10], [30, 4]]) circle(ctx, x, y, 1.6, c1);
  },
  bread(ctx, c1, c2, c3) {
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(-6, -4, 30, 14, 0, Math.PI, 0); ctx.lineTo(24, 4); ctx.lineTo(-36, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c3; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-26 + k * 12, -8); ctx.quadraticCurveTo(-22 + k * 12, -14, -18 + k * 12, -10); ctx.stroke(); }
    ctx.fillStyle = c3; roundRect(ctx, 26, -4, 12, 9, 2); ctx.fill();
    ctx.fillStyle = '#f0b43a'; ctx.beginPath(); ctx.ellipse(36, 8, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5f8f3e'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-30, 8); ctx.lineTo(-20, 6); ctx.stroke();
  },
};
