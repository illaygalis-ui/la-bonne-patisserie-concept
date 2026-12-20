// Dialogue panel with portrait, typewriter text and click/tap/key to continue.
import { h, wait } from './dom.js';
import { drawCharacter, headY } from '../render/characters.js';

export class Dialogue {
  constructor(root, renderer) {
    this.renderer = renderer;
    this.portrait = h('canvas', { class: 'dlg-portrait', 'aria-hidden': 'true' });
    this.nameEl = h('div', { class: 'dlg-name' });
    this.titleEl = h('div', { class: 'dlg-title' });
    this.textEl = h('p', { class: 'dlg-text', 'aria-live': 'polite' });
    this.hint = h('div', { class: 'dlg-next' }, h('span', { class: 'dlg-next-label' }, 'continue'), h('span', { class: 'chev' }));
    this.panel = h('div', { class: 'dialogue', role: 'dialog' },
      h('div', { class: 'dlg-frame' }, this.portrait),
      h('div', { class: 'dlg-body' }, h('div', { class: 'dlg-head' }, this.nameEl, this.titleEl), this.textEl, this.hint));
    this.catcher = h('div', { class: 'dlg-catch' });
    root.append(this.catcher, this.panel);
    this.onAdvance = null;
    const adv = (e) => { e.preventDefault(); this.onAdvance?.(); };
    this.catcher.addEventListener('pointerup', adv);
    this.panel.addEventListener('pointerup', adv);
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.onAdvance?.(); }
    });
    this.art = null;
    renderer.frameHooks.add(() => this.drawPortrait());
  }

  get height() { return this.active ? this.panel.getBoundingClientRect().height + 24 : 0; }

  drawPortrait() {
    if (!this.active || !this.art || this.panel.classList.contains('narration')) return;
    const c = this.portrait;
    const cw = c.clientWidth, ch = c.clientHeight;
    if (!cw) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const s = (ch / 100) * (this.art.kind === 'dragon' ? 1.45 : 2.15);
    const hy = headY(this.art);
    const fx = this.art.kind === 'dragon' ? cw * 0.5 - 30 * s : cw * 0.5 - 3 * s;
    drawCharacter(ctx, this.art, fx, ch * 0.5 - hy * s + (this.art.kind === 'dragon' ? 6 * s : 8 * s), { s, t: this.renderer.time, facing: 1 });
  }

  // lines: strings (guest speaks) or { narrator: true, text }.
  async play(lines, { guest = null, style = '' } = {}) {
    this.active = true;
    this.panel.className = 'dialogue ' + style;
    this.catcher.classList.add('on');
    await wait(20);
    this.panel.classList.add('show');
    for (const line of lines) {
      const narr = typeof line === 'object' && line.narrator;
      const text = typeof line === 'string' ? line : line.text;
      this.panel.classList.toggle('narration', !!narr || !guest);
      if (guest && !narr) {
        this.art = guest.art;
        this.nameEl.textContent = guest.name;
        this.titleEl.textContent = guest.title;
      } else {
        this.nameEl.textContent = '';
        this.titleEl.textContent = '';
      }
      await this.type(text);
    }
    this.panel.classList.remove('show');
    this.catcher.classList.remove('on');
    this.active = false;
    await wait(250);
  }

  type(text) {
    return new Promise((resolve) => {
      this.textEl.textContent = '';
      this.hint.classList.remove('on');
      const span = document.createElement('span');
      const rest = document.createElement('span');
      rest.className = 'ghost';
      rest.textContent = text; // reserve the final layout so the panel doesn't jump
      this.textEl.append(span, rest);
      let i = 0, done = false, timer = 0;
      const finish = () => {
        done = true; clearTimeout(timer);
        span.textContent = text; rest.textContent = '';
        this.hint.classList.add('on');
      };
      const step = () => {
        if (done) return;
        i++;
        span.textContent = text.slice(0, i);
        rest.textContent = text.slice(i);
        if (i >= text.length) return finish();
        const ch = text[i - 1];
        const delay = /[.!?]/.test(ch) ? 260 : /[,;:]/.test(ch) ? 120 : 22;
        timer = setTimeout(step, delay);
      };
      this.onAdvance = () => {
        if (!done) finish();
        else { this.onAdvance = null; resolve(); }
      };
      timer = setTimeout(step, 120);
    });
  }
}
