// Beam physics: a damped spring on the lens angle (it swings and overshoots),
// plus focus that builds while the light is held still.
import { CONFIG as C } from './config.js';
import { clamp, angleDiff, smooth } from './util.js';

const B = C.beam;

export class Beam {
  constructor() {
    this.reset();
  }

  reset() {
    this.angle = 0.42;
    this.vel = 0;
    this.target = 0.42;
    this.focus = 0;
    this.stillTime = 0;
    this.lastTarget = this.target;
    this.widthMult = 1;
    this.dampingMult = 1;
    this.gustMult = 1;
  }

  aimAt(x, y) {
    const dx = Math.max(24, x - C.lamp.x);
    this.target = clamp(Math.atan2(y - C.lamp.y, dx), B.minAngle, B.maxAngle);
  }

  update(dt, torque) {
    const err = angleDiff(this.target, this.angle);
    const acc = B.stiffness * err - B.damping * this.dampingMult * this.vel + torque;
    this.vel += acc * dt;
    this.angle += this.vel * dt;
    if (this.angle < B.minAngle - 0.08) { this.angle = B.minAngle - 0.08; this.vel *= -0.3; }
    if (this.angle > B.maxAngle + 0.08) { this.angle = B.maxAngle + 0.08; this.vel *= -0.3; }

    // Focus: the pointer and the lens both have to be (nearly) still.
    const targetMoved = Math.abs(this.target - this.lastTarget) / Math.max(dt, 1e-4);
    this.lastTarget = this.target;
    const still = Math.abs(this.vel) < B.stillVelocity && targetMoved < 0.35 && Math.abs(err) < 0.08;
    if (still) this.stillTime += dt;
    else this.stillTime = Math.max(0, this.stillTime - dt * 4);
    this.focus = smooth(B.focusDelay, B.focusDelay + B.focusRampTime, this.stillTime);
  }

  get halfWidth() {
    return B.halfWidth * this.widthMult * (1 - (1 - B.focusWidthMult) * this.focus);
  }
  get range() {
    return B.range * (1 + (B.focusRangeMult - 1) * this.focus);
  }

  // 0..1 brightness at world point (x, y); 0 outside the cone.
  illumination(x, y) {
    const dx = x - C.lamp.x, dy = y - C.lamp.y;
    const dist = Math.hypot(dx, dy);
    const range = this.range;
    if (dist > range * 0.95) return 0;
    const d = Math.abs(angleDiff(Math.atan2(dy, dx), this.angle));
    const hw = this.halfWidth * 1.08;
    if (d > hw) return 0;
    return (1 - dist / range) * 0.6 + 0.4;
  }
}
