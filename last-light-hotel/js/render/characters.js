// Guest characters. Origin is at the feet; +x is the direction they face.
// Art is data-driven (see guests.js `art`) so new guests can reuse the humanoid or dragon.
import { rgba, mix, shade, roundRect, ellipse, circle, flicker } from './util.js';
import { drawGlyph } from './script.js';

export function drawCharacter(ctx, art, x, y, opts = {}) {
  const { s = 1, facing = 1, t = 0, pose = 'stand', alpha = 1, walkPhase = 0, light = () => {} } = opts;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(facing * s * (art.height || 1), s * (art.height || 1));
  const toWorld = (lx, ly) => [x + lx * facing * s, y + ly * s];
  if (art.kind === 'dragon') drawDragon(ctx, art, t, pose, toWorld, light);
  else drawHumanoid(ctx, art, t, pose, walkPhase, toWorld, light);
  ctx.restore();
}

// Where the head sits, for portraits.
export const headY = (art) => (art.kind === 'dragon' ? -60 : -64 * (art.height || 1));

// ---------------- humanoid ----------------
function drawHumanoid(ctx, a, t, pose, walkPhase, toWorld, light) {
  const sit = pose === 'sit';
  const sleep = pose === 'sleep' || pose === 'sitsleep';
  const seated = sit || pose === 'sitsleep';
  const breath = Math.sin(t * 1.8) * 0.6;
  const bob = pose === 'walk' ? Math.abs(Math.sin(walkPhase)) * -1.6 : 0;
  const stout = a.build === 'stout';
  const sw = stout ? 12.5 : 10.5;
  const lower = seated ? -1 : 0;
  const hip = -22 + lower;
  const sh = -52 + lower + bob - breath * 0.3;
  const hy = -64 + lower + bob - breath * 0.4;
  const coat = a.coat, coatD = shade(coat, -0.35), coatL = shade(coat, 0.18);
  const trousers = a.trousers || '#2e2a36';
  const skin = a.skin || '#e5b48e';

  ellipse(ctx, 0, 0, seated ? 18 : 15, 3.2, 'rgba(30,18,30,0.28)');

  // legs
  ctx.lineCap = 'round';
  if (seated) {
    ctx.strokeStyle = rgba(trousers); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-2, hip + 1); ctx.lineTo(17, hip + 1); ctx.lineTo(18, -2); ctx.stroke();
    ellipse(ctx, 20, -1.5, 5, 2.6, '#2a1f1c');
  } else {
    const sw2 = pose === 'walk' ? Math.sin(walkPhase) * 0.45 : 0;
    for (const [dx, ang, dark] of [[-2.5, -sw2, true], [2.5, sw2, false]]) {
      ctx.save(); ctx.translate(dx, hip); ctx.rotate(ang);
      ctx.fillStyle = rgba(dark ? shade(trousers, -0.25) : trousers);
      roundRect(ctx, -3, 0, 6, -hip - 2, 2.5); ctx.fill();
      ellipse(ctx, 2.2, -hip - 1.5, 5, 2.6, '#2a1f1c');
      ctx.restore();
    }
  }

  // back arm
  ctx.strokeStyle = rgba(coatD); ctx.lineWidth = 5.6;
  const backSwing = pose === 'walk' ? Math.sin(walkPhase) * 6 : 0;
  ctx.beginPath(); ctx.moveTo(-sw + 3, sh + 3); ctx.quadraticCurveTo(-sw - 1, sh + 14, -sw + 1 - backSwing, sh + 24); ctx.stroke();
  circle(ctx, -sw + 1 - backSwing, sh + 25.5, 2.6, rgba(shade(skin, -0.15)));

  // body / coat
  const hem = seated ? hip + 5 : a.cloak ? -3 : -11;
  const hw = seated ? 13 : a.cloak ? 17 : stout ? 15 : 13;
  const cg = ctx.createLinearGradient(-hw, 0, hw, 0);
  cg.addColorStop(0, rgba(coatD)); cg.addColorStop(0.55, rgba(coat)); cg.addColorStop(1, rgba(coatL));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-sw, sh + 4);
  ctx.quadraticCurveTo(-sw, sh - 2, -sw + 5, sh - 3);
  ctx.lineTo(sw - 5, sh - 3);
  ctx.quadraticCurveTo(sw + 1, sh - 2, sw, sh + 4);
  ctx.lineTo(hw - (seated && !a.cloak ? 2 : 0), hem);
  ctx.quadraticCurveTo(0, hem + 3, -hw, hem);
  ctx.closePath(); ctx.fill();
  // coat details
  ctx.strokeStyle = rgba(coatD, 0.8); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(4, sh - 1); ctx.quadraticCurveTo(6, (sh + hem) / 2, 5, hem); ctx.stroke();
  if (a.buttons) for (let i = 0; i < 3; i++) circle(ctx, 7.5, sh + 7 + i * 8, 1.2, a.buttons);
  if (a.cloak) {
    ctx.fillStyle = rgba(coatD, 0.6);
    ctx.beginPath(); ctx.moveTo(-sw + 1, sh); ctx.quadraticCurveTo(-sw - 6, sh + 10, -hw + 2, hem); ctx.lineTo(-hw + 7, hem); ctx.quadraticCurveTo(-sw, sh + 12, -sw + 4, sh); ctx.fill();
  }

  // neck & scarf
  ctx.fillStyle = rgba(shade(skin, -0.12)); ctx.fillRect(-2, sh - 6, 5, 5);
  if (a.scarf) {
    ellipse(ctx, 0.5, sh - 1.5, 7.5, 3.6, a.scarf);
    ctx.fillStyle = rgba(shade(a.scarf, -0.18));
    ctx.beginPath(); ctx.moveTo(3, sh); ctx.quadraticCurveTo(7, sh + 10 + Math.sin(t * 1.4) * 1.2, 5, sh + 18); ctx.lineTo(9, sh + 17); ctx.quadraticCurveTo(9, sh + 8, 6, sh); ctx.fill();
  }

  // head
  const hr = 9.5;
  if (a.hairStyle === 'bun') {
    circle(ctx, -8.5, hy - 5, 4.6, rgba(shade(a.hair, -0.1)));
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-12, hy - 8); ctx.lineTo(-5, hy - 3); ctx.stroke();
  }
  const hg = ctx.createRadialGradient(3, hy - 3, 1, 1, hy, hr + 2);
  hg.addColorStop(0, rgba(shade(skin, 0.12))); hg.addColorStop(1, rgba(skin));
  circle(ctx, 1, hy, hr, hg);
  // ear
  circle(ctx, -2.5, hy + 1, 2.2, rgba(shade(skin, -0.12)));
  // hair
  if (a.hair) {
    ctx.fillStyle = rgba(a.hair);
    ctx.beginPath();
    if (a.hairStyle === 'bun') {
      ctx.arc(1, hy, hr + 0.6, Math.PI * 0.95, Math.PI * 1.95); ctx.quadraticCurveTo(2, hy - 4, -4, hy + 2); ctx.closePath();
    } else {
      ctx.arc(1, hy, hr + 0.4, Math.PI * 0.8, Math.PI * 1.25); ctx.lineTo(-4, hy + 3); ctx.closePath();
    }
    ctx.fill();
  }
  // face
  const blink = sleep || (t % 4.3) < 0.13;
  const ex = 5.6, ey = hy - 1;
  ctx.strokeStyle = '#2a1e22'; ctx.fillStyle = '#2a1e22';
  if (blink) { ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(ex, ey, 1.4, 0.2, Math.PI - 0.2); ctx.stroke(); }
  else circle(ctx, ex, ey, 1.15, '#2a1e22');
  circle(ctx, 10.2, hy + 1.5, 1.9, rgba(shade(skin, -0.1)));
  circle(ctx, 5.5, hy + 3.6, 2.1, 'rgba(232,120,110,0.32)');
  if (a.beard) {
    ctx.fillStyle = rgba(a.hair);
    ctx.beginPath();
    ctx.moveTo(-1.5, hy + 1); ctx.quadraticCurveTo(-1, hy + 12, 4, hy + 14); ctx.quadraticCurveTo(10, hy + 12, 10.5, hy + 4);
    ctx.quadraticCurveTo(7, hy + 6.5, 3, hy + 4.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(shade(a.hair, -0.08));
    ellipse(ctx, 8, hy + 4.2, 3.6, 1.4);
    ctx.fill();
    ctx.fillStyle = rgba(a.hair); ctx.fillRect(3.5, ey - 3.6, 4.5, 1.6);
  } else {
    ctx.strokeStyle = 'rgba(90,40,40,0.55)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(7, hy + 5.2, 1.6, 0.2, 1.6); ctx.stroke();
    ctx.strokeStyle = rgba(shade(a.hair || '#555', -0.3)); ctx.beginPath(); ctx.moveTo(3.8, ey - 3); ctx.lineTo(7.4, ey - 3.4); ctx.stroke();
  }
  if (a.hat === 'cap') {
    ctx.fillStyle = rgba(a.hatColor || '#24364f');
    ctx.beginPath(); ctx.ellipse(0.5, hy - 6, 10.5, 5.6, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10, hy - 6.5, 21, 2.6);
    ctx.fillStyle = rgba(shade(a.hatColor || '#24364f', -0.25));
    ctx.beginPath(); ctx.moveTo(8, hy - 6.5); ctx.quadraticCurveTo(15, hy - 6.5, 15.5, hy - 4); ctx.lineTo(8, hy - 4); ctx.fill();
    circle(ctx, 0.5, hy - 11.4, 1.2, a.buttons || '#d9b25c');
  }

  // front arm + prop
  ctx.strokeStyle = rgba(coat); ctx.lineWidth = 5.8;
  if (a.prop === 'book') {
    const hx = sw + 6, hyy = sh + 14;
    ctx.beginPath(); ctx.moveTo(sw - 3, sh + 3); ctx.quadraticCurveTo(sw + 1, sh + 16, hx - 2, hyy); ctx.stroke();
    // open book
    ctx.fillStyle = '#6b3a2e';
    ctx.beginPath(); ctx.moveTo(hx - 8, hyy - 4); ctx.lineTo(hx + 2, hyy); ctx.lineTo(hx + 12, hyy - 5); ctx.lineTo(hx + 12, hyy - 3); ctx.lineTo(hx + 2, hyy + 2); ctx.lineTo(hx - 8, hyy - 2); ctx.fill();
    ctx.fillStyle = '#f6ecd6';
    ctx.beginPath(); ctx.moveTo(hx - 7, hyy - 5.5); ctx.lineTo(hx + 2, hyy - 1.5); ctx.lineTo(hx + 11, hyy - 6.5); ctx.lineTo(hx + 11, hyy - 9); ctx.lineTo(hx + 2, hyy - 4.5); ctx.lineTo(hx - 7, hyy - 8.5); ctx.fill();
    circle(ctx, hx - 1, hyy + 1, 2.5, rgba(skin));
    if (a.glyphs) {
      const letters = 'VELISHAUMR';
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.22 + k / 3) % 1;
        const gx = hx + 2 + Math.sin(ph * 6 + k) * 6;
        const gy = hyy - 10 - ph * 34;
        ctx.globalAlpha *= 1;
        const al = Math.sin(ph * Math.PI);
        drawGlyph(ctx, letters[(k + Math.floor(t * 0.22 + k / 3)) % letters.length], gx, gy, 7, rgba('#f2c56a', al * 0.95));
        const [wx, wy] = toWorld(gx, gy);
        light(wx, wy, 14, '#ffd37a', al * 0.25);
      }
    }
  } else if (a.prop === 'lantern') {
    const hx = sw + 2, hyy = sh + 24;
    ctx.beginPath(); ctx.moveTo(sw - 3, sh + 3); ctx.quadraticCurveTo(sw + 2, sh + 14, hx, hyy - 2); ctx.stroke();
    circle(ctx, hx, hyy - 1, 2.6, rgba(skin));
    const sway = Math.sin(t * 1.5) * 0.12;
    ctx.save(); ctx.translate(hx, hyy); ctx.rotate(sway);
    ctx.strokeStyle = '#8a6a30'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, 2, 3, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#b98a3e'; ctx.fillRect(-4, 3, 8, 2); ctx.fillRect(-4, 13, 8, 2);
    const f = flicker(t, 5);
    ctx.fillStyle = rgba('#ffe7a0', 0.85 * f); ctx.fillRect(-3.2, 5, 6.4, 8);
    ctx.fillStyle = '#b98a3e'; ctx.fillRect(-4, 5, 1, 8); ctx.fillRect(3, 5, 1, 8);
    ctx.restore();
    const [wx, wy] = toWorld(hx, hyy + 9);
    light(wx, wy, 34, '#ffc870', 0.4 * flicker(t, 5));
  } else {
    ctx.beginPath(); ctx.moveTo(sw - 3, sh + 3); ctx.quadraticCurveTo(sw + 1, sh + 14, sw - 1, sh + 24); ctx.stroke();
    circle(ctx, sw - 1, sh + 25.5, 2.6, rgba(skin));
  }

  if (sleep) drawZs(ctx, 6, hy - 14, t);
}

function drawZs(ctx, x, y, t) {
  ctx.save();
  ctx.font = 'italic 600 9px "Cormorant Garamond", serif';
  ctx.textAlign = 'center';
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.35 + k / 3) % 1;
    ctx.fillStyle = `rgba(240,236,255,${Math.sin(ph * Math.PI) * 0.85})`;
    ctx.save(); ctx.translate(x + ph * 10, y - ph * 20); ctx.scale(Math.sign(ctx.getTransform().a) || 1, 1);
    ctx.fillText('z', 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------- dragon ----------------
function drawDragon(ctx, a, t, pose, toWorld, light) {
  const sleep = pose === 'sleep' || pose === 'sitsleep';
  const breathe = 1 + Math.sin(t * (sleep ? 1.1 : 1.7)) * 0.025;
  const body = a.body, dark = a.bodyDark, belly = a.belly;
  ellipse(ctx, -4, 0, 50, 6, 'rgba(30,18,30,0.3)');

  // tail curling round the front, drawn as tapering beads along a bezier
  const sway = Math.sin(t * 1.2) * 6;
  const P0 = [-34, -14], P1 = [-70, -10], P2 = [-50, 6], P3 = [8 + sway * 0.3, 1];
  const bez = (k, i) => Math.pow(1 - k, 3) * P0[i] + 3 * Math.pow(1 - k, 2) * k * P1[i] + 3 * (1 - k) * k * k * P2[i] + k * k * k * P3[i];
  for (let i = 0; i <= 26; i++) {
    const k = i / 26;
    circle(ctx, bez(k, 0), bez(k, 1) - 3, 8 - k * 5.6, rgba(mix(dark, body, k * 0.6)));
  }
  const tx = bez(1, 0), ty = bez(1, 1) - 3;
  ctx.fillStyle = rgba(dark);
  ctx.beginPath(); ctx.moveTo(tx, ty - 1); ctx.lineTo(tx + 6, ty - 6 + sway * 0.2); ctx.lineTo(tx + 10, ty); ctx.lineTo(tx + 5, ty + 4); ctx.closePath(); ctx.fill();

  // folded wing (behind body)
  const wt = Math.sin(t * 0.7) * 2;
  ctx.fillStyle = rgba(a.wing);
  ctx.beginPath();
  ctx.moveTo(-6, -40);
  ctx.lineTo(-26, -76 - wt);
  ctx.lineTo(-30, -70 - wt);
  ctx.quadraticCurveTo(-44, -58, -50, -38);
  ctx.quadraticCurveTo(-44, -42, -40, -36);
  ctx.quadraticCurveTo(-34, -42, -28, -34);
  ctx.quadraticCurveTo(-20, -40, -12, -32);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(shade(a.wing, -0.3)); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-26, -75 - wt); ctx.lineTo(-40, -37); ctx.moveTo(-26, -75 - wt); ctx.lineTo(-28, -35); ctx.moveTo(-26, -75 - wt); ctx.lineTo(-16, -35); ctx.stroke();

  // haunch & body
  ctx.save(); ctx.translate(-8, -24); ctx.scale(1, breathe);
  const bg = ctx.createRadialGradient(-6, -14, 4, 0, 0, 40);
  bg.addColorStop(0, rgba(shade(body, 0.15))); bg.addColorStop(1, rgba(dark));
  ellipse(ctx, 0, 0, 34, 24, bg);
  // spine ridges
  ctx.fillStyle = rgba(a.horn, 0.9);
  for (let i = 0; i < 5; i++) { const ang = Math.PI * (1.15 + i * 0.12); const rx = Math.cos(ang) * 33, ry = Math.sin(ang) * 23; ctx.beginPath(); ctx.moveTo(rx - 2, ry + 1); ctx.lineTo(rx + Math.cos(ang) * 4, ry + Math.sin(ang) * 5); ctx.lineTo(rx + 3, ry + 2); ctx.fill(); }
  ctx.restore();
  // back leg
  ellipse(ctx, -24, -12, 15, 11, rgba(mix(body, dark, 0.4)));
  ellipse(ctx, -14, -2.5, 8, 3.2, rgba(dark));
  // belly
  ctx.save(); ctx.translate(10, -24); ctx.scale(1, breathe);
  ellipse(ctx, 0, 0, 13, 19, rgba(belly));
  ctx.strokeStyle = rgba(shade(belly, -0.2), 0.8); ctx.lineWidth = 0.9;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-10, i * 5); ctx.quadraticCurveTo(0, i * 5 + 2, 10, i * 5); ctx.stroke(); }
  ctx.restore();
  // front legs
  for (const lx of [8, 20]) {
    ctx.fillStyle = rgba(lx === 8 ? dark : body);
    roundRect(ctx, lx - 4, -18, 8, 18, 4); ctx.fill();
    ctx.fillStyle = rgba(a.horn);
    for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.moveTo(lx - 3 + c * 3, -1); ctx.lineTo(lx - 1.5 + c * 3 + 2, 1); ctx.lineTo(lx + c * 3 - 1, -1.5); ctx.fill(); }
  }

  // neck & head
  const hd = sleep ? 18 : 0;
  const nodY = Math.sin(t * 0.9) * 1.2;
  const head = [32, -60 + hd + nodY];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const nx = 6 + (head[0] - 6) * k - Math.sin(k * Math.PI) * 4;
    const ny = -36 + (head[1] + 4 - -36) * k;
    circle(ctx, nx, ny, 11 - k * 3, rgba(mix(body, shade(body, 0.08), k)));
  }
  // frill
  ctx.fillStyle = rgba(a.horn, 0.95);
  for (let i = 0; i < 4; i++) { const k = 0.25 + i * 0.18; const nx = 6 + (head[0] - 6) * k - 9, ny = -36 + (head[1] - -36) * k; ctx.beginPath(); ctx.moveTo(nx, ny - 2); ctx.lineTo(nx - 6, ny - 5); ctx.lineTo(nx + 1, ny + 3); ctx.fill(); }
  const [hx, hy] = head;
  // horns
  ctx.fillStyle = rgba(a.horn);
  ctx.beginPath(); ctx.moveTo(hx - 6, hy - 6); ctx.quadraticCurveTo(hx - 16, hy - 12, hx - 20, hy - 22); ctx.quadraticCurveTo(hx - 10, hy - 14, hx - 2, hy - 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 1, hy - 8); ctx.quadraticCurveTo(hx - 6, hy - 18, hx - 8, hy - 26); ctx.quadraticCurveTo(hx - 1, hy - 17, hx + 3, hy - 9); ctx.fill();
  // skull + snout
  const hg = ctx.createRadialGradient(hx, hy - 4, 2, hx + 2, hy, 16);
  hg.addColorStop(0, rgba(shade(body, 0.2))); hg.addColorStop(1, rgba(body));
  ellipse(ctx, hx, hy, 12.5, 9.5, hg);
  ctx.fillStyle = hg;
  roundRect(ctx, hx + 2, hy - 4, 18, 10.5, 5); ctx.fill();
  ctx.strokeStyle = rgba(dark); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(hx + 4, hy + 4); ctx.quadraticCurveTo(hx + 12, hy + 6, hx + 19, hy + 3); ctx.stroke();
  circle(ctx, hx + 16.5, hy - 1.5, 1.2, rgba(dark));
  // brow + eye
  if (sleep) {
    ctx.strokeStyle = rgba(dark); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx + 2, hy - 3, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
  } else {
    const blink = (t % 5.1) < 0.14;
    if (blink) { ctx.strokeStyle = rgba(dark); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx - 1, hy - 3); ctx.lineTo(hx + 5, hy - 3); ctx.stroke(); }
    else {
      ellipse(ctx, hx + 2, hy - 3, 3.6, 2.8, a.eye);
      ellipse(ctx, hx + 2.6, hy - 3, 0.9, 2.4, '#2a1410');
      circle(ctx, hx + 1.2, hy - 4, 0.7, '#fff');
    }
    ctx.fillStyle = rgba(dark); ctx.beginPath(); ctx.moveTo(hx - 3, hy - 6.5); ctx.quadraticCurveTo(hx + 3, hy - 9, hx + 8, hy - 6); ctx.lineTo(hx + 7, hy - 5); ctx.quadraticCurveTo(hx + 2, hy - 7, hx - 3, hy - 5); ctx.fill();
  }
  // cheek glow from the inner fire
  const f = flicker(t, 2.2);
  circle(ctx, hx + 6, hy + 3, 3, rgba('#ff9a50', 0.25 * f));
  const [wx, wy] = toWorld(0, -26);
  light(wx, wy, 90, '#ff8a40', 0.28 * f);

  // smoke puffs from the nostril every few seconds
  const cyc = (t % 4.5) / 4.5;
  if (cyc < 0.6) {
    for (let k = 0; k < 3; k++) {
      const ph = cyc / 0.6 - k * 0.18;
      if (ph <= 0 || ph >= 1) continue;
      circle(ctx, hx + 19 + ph * 10 + k * 2, hy - 3 - ph * 22, 2 + ph * 5, `rgba(200,190,190,${(1 - ph) * 0.45})`);
    }
  }
  if (sleep) drawZs(ctx, hx + 6, hy - 14, t);
}

// A humanoid asleep in the room's bed (room-local coordinates, bed at x 102..168).
export function drawSleeperInBed(ctx, art, t) {
  const skin = art.skin || '#e5b48e';
  const breathe = Math.sin(t * 1.1) * 0.8;
  // body hump under the quilt
  ctx.fillStyle = '#c9614e';
  ctx.beginPath(); ctx.ellipse(130, 110 - breathe * 0.3, 24, 6 + breathe * 0.3, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,220,0.25)';
  ctx.beginPath(); ctx.ellipse(126, 107, 14, 2, 0, Math.PI, 0); ctx.fill();
  // head on the pillow
  circle(ctx, 154, 101, 7, rgba(skin));
  if (art.hair) {
    ctx.fillStyle = rgba(art.hair);
    ctx.beginPath(); ctx.arc(154, 101, 7.4, -Math.PI * 0.1, Math.PI * 0.75); ctx.closePath(); ctx.fill();
    if (art.hairStyle === 'bun') circle(ctx, 160, 98, 3.4, rgba(shade(art.hair, -0.1)));
  }
  if (art.beard) { ctx.fillStyle = rgba(art.hair); ctx.beginPath(); ctx.ellipse(147.5, 104, 3.8, 5, 0.5, 0, Math.PI * 2); ctx.fill(); }
  if (art.hat === 'cap') { ctx.fillStyle = rgba(art.hatColor || '#24364f'); ctx.beginPath(); ctx.arc(155, 99.5, 7.2, Math.PI * 1.1, Math.PI * 1.9); ctx.fill(); }
  ctx.strokeStyle = '#2a1e22'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(150.5, 100, 1.3, 0.2, Math.PI - 0.2); ctx.stroke();
  drawZs(ctx, 146, 88, t);
}
