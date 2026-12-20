// Procedural sound with Web Audio: rain, wind, thunder, foghorn, bells.
// Nothing is loaded from files. Everything is silent until the first click.
export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    this.master.connect(comp).connect(ctx.destination);

    // shared noise buffer
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brown.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * d[i]) / 1.02;
      b[i] = last * 3.5;
    }

    // rain bed
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    const rain = this.loop(this.noise);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.master);

    // wind / sea rumble
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 380; this.windFilter.Q.value = 2;
    this.loop(this.brown).connect(this.windFilter).connect(this.windGain).connect(this.master);
  }

  loop(buffer) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer; s.loop = true; s.start();
    return s;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.1);
  }

  setStorm(storm, t) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(0.035 + 0.11 * storm, now, 0.5);
    this.windGain.gain.setTargetAtTime(0.12 + 0.3 * storm, now, 0.5);
    this.windFilter.frequency.setTargetAtTime(260 + 260 * storm + Math.sin(t * 0.7) * 120 * storm, now, 0.3);
  }

  env(node, peak, attack, decay, at = 0) {
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    node.connect(g).connect(this.master);
    return g;
  }

  noiseBurst(type, freq, peak, attack, decay, at = 0, brown = false) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = brown ? this.brown : this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    s.connect(f);
    this.env(f, peak, attack, decay, at);
    s.start(this.ctx.currentTime + at, Math.random());
    s.stop(this.ctx.currentTime + at + attack + decay + 0.1);
    return f;
  }

  tone(type, freq, peak, attack, decay, at = 0, endFreq) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    const t = this.ctx.currentTime + at;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + attack + decay);
    this.env(o, peak, attack, decay, at);
    o.start(t);
    o.stop(t + attack + decay + 0.1);
    return o;
  }

  crack() { this.noiseBurst('highpass', 1800, 0.25, 0.005, 0.35); }

  thunder(power = 1) {
    if (!this.ctx) return;
    this.noiseBurst('lowpass', 220, 1.4 * power, 0.05, 2.8, 0, true);
    this.noiseBurst('lowpass', 520, 0.5 * power, 0.02, 0.9, 0.05);
    this.noiseBurst('lowpass', 140, 0.9 * power, 0.3, 2.2, 0.5, true);
  }

  gust(dir) {
    if (!this.ctx) return;
    const f = this.noiseBurst('bandpass', 500, 0.35, 0.15, 0.6);
    if (f) { f.Q.value = 1.5; f.frequency.exponentialRampToValueAtTime(dir > 0 ? 300 : 1100, this.ctx.currentTime + 0.6); }
  }

  crash() {
    if (!this.ctx) return;
    this.tone('sine', 90, 0.9, 0.01, 0.9, 0, 32);
    this.noiseBurst('lowpass', 900, 0.8, 0.01, 1.1);
    this.tone('sawtooth', 130, 0.08, 0.3, 1.4, 0.2, 62);   // groaning hull
    this.tone('sine', 523, 0.08, 0.01, 1.2, 0.5);          // the ship's bell, once
  }

  saved() {
    this.tone('sine', 784, 0.16, 0.005, 1.4);
    this.tone('sine', 1568, 0.05, 0.005, 0.8);
  }

  collect() {
    this.tone('triangle', 660, 0.18, 0.005, 0.25);
    this.tone('triangle', 990, 0.16, 0.005, 0.35, 0.07);
    this.tone('sine', 1320, 0.08, 0.005, 0.5, 0.14);
  }

  foghorn() {
    if (!this.ctx) return;
    for (const [f, g] of [[73, 0.35], [110, 0.22], [146, 0.08]]) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      o.connect(lp);
      const gain = this.env(lp, g, 0.25, 2.4);
      o.start(); o.stop(this.ctx.currentTime + 2.8);
      void gain;
    }
  }

  lampOut() {
    this.tone('sine', 220, 0.3, 0.01, 1.2, 0, 70);
    this.noiseBurst('lowpass', 300, 0.3, 0.01, 0.5);
  }

  lampOn() {
    this.noiseBurst('bandpass', 2400, 0.12, 0.01, 0.2);
    this.tone('sine', 330, 0.12, 0.05, 0.8, 0.05, 440);
  }

  upgrade() {
    this.tone('sine', 523, 0.14, 0.01, 0.8);
    this.tone('sine', 659, 0.12, 0.01, 0.8, 0.09);
    this.tone('sine', 784, 0.12, 0.01, 1.1, 0.18);
  }

  click() { this.tone('triangle', 900, 0.06, 0.002, 0.08); }

  dawn() {
    [392, 494, 587, 784].forEach((f, i) => this.tone('sine', f, 0.09, 0.4, 3.5, i * 0.35));
  }
}
