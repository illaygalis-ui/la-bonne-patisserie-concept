// Small math helpers and the shared world geometry (depth, perspective, waves).
import { CONFIG as C } from './config.js';

export const W = C.world.width;
export const H = C.world.height;
export const HZ = C.world.horizonY;
export const K = C.world.groundStretch;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const rand = (a, b) => a + Math.random() * (b - a);
export const randRange = (r) => rand(r[0], r[1]);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

export function mix(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
export function rgba(c, a = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
}

// 0 at the horizon, 1 at the bottom edge of the world (can exceed 1 below it).
export function depthAt(y) {
  return clamp((y - HZ) / (H - HZ), 0, 1.3);
}
// Size multiplier for things on the water at screen-y.
export function persp(y) {
  return 0.3 + 0.75 * depthAt(y);
}

// Height of the sea surface (positive = up) at screen position x,y.
export function waveH(x, y, t, storm) {
  const d = depthAt(y);
  const k = 1 / persp(y);
  const amp = (1.4 + 14 * d) * (0.45 + 0.8 * storm);
  return amp * (
    0.55 * Math.sin(x * 0.0105 * k + t * 1.25 + y * 0.071) +
    0.3 * Math.sin(x * 0.024 * k - t * 1.75 + y * 0.13) +
    0.25 * Math.sin(x * 0.0046 * k + t * 0.62 - y * 0.021)
  );
}
export function waveSlope(x, y, t, storm) {
  return (waveH(x + 6, y, t, storm) - waveH(x - 6, y, t, storm)) / 12;
}

export function formatClock(progress) {
  const mins = Math.floor(clamp(progress, 0, 1) * C.night.hours * 60);
  const h24 = (C.night.startHour + Math.floor(mins / 60)) % 24;
  const m = mins % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { time: `${h12}:${String(m).padStart(2, '0')}`, ampm: h24 >= 12 ? 'PM' : 'AM' };
}
