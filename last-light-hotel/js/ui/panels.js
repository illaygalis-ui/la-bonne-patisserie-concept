// HUD, banners, letters, cards and screens. Each interactive piece returns a Promise.
import { h, wait, showEl, hideEl, shellIcon } from './dom.js';
import { drawKeepsake, drawDish } from '../render/props.js';
import { TAGS } from '../data/hotel.js';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const word = (n) => WORDS[n] || String(n);

export class Panels {
  constructor(root, renderer) {
    this.root = root;
    this.renderer = renderer;
    this.animated = new Set(); // canvases redrawn every frame
    renderer.frameHooks.add(() => { for (const fn of this.animated) fn(renderer.time); });
    this.buildHud();
  }

  // ---------- HUD ----------
  buildHud() {
    this.dayEl = h('div', { class: 'hud-day' });
    this.phaseEl = h('div', { class: 'hud-phase' });
    this.shellEl = h('span', { class: 'hud-shell-count' }, '0');
    this.keepEl = h('div', { class: 'hud-keeps' });
    this.hudLeft = h('div', { class: 'hud hud-left' },
      h('div', { class: 'hud-when' }, this.dayEl, this.phaseEl),
      h('div', { class: 'hud-shells', title: 'Shells: the cliff-top currency' }, shellIcon(18), this.shellEl),
      this.keepEl);
    this.letterBtn = h('button', { class: 'btn ghost small hud-letter', type: 'button' }, 'Letter');
    this.menuBtn = h('button', { class: 'btn ghost small icon-btn', type: 'button', 'aria-label': 'Menu' }, h('span', { class: 'burger' }));
    this.hudRight = h('div', { class: 'hud hud-right' }, this.letterBtn, this.menuBtn);
    this.root.append(this.hudLeft, this.hudRight);
    this.letterBtn.style.display = 'none';
  }

  updateHud(state, phase, totalDays, keepsakes) {
    const d = Math.min(state.day, totalDays);
    this.dayEl.textContent = state.step === 'end' ? 'The hotel at night' : `Day ${d} of ${totalDays}`;
    this.phaseEl.textContent = phase || '';
    const prev = Number(this.shellEl.textContent);
    this.shellEl.textContent = state.shells;
    if (prev !== state.shells) { this.shellEl.parentElement.classList.remove('bump'); void this.shellEl.offsetWidth; this.shellEl.parentElement.classList.add('bump'); }
    const ids = state.keepsakes.join(',');
    if (this.keepEl.dataset.ids !== ids) {
      this.keepEl.dataset.ids = ids;
      this.keepEl.replaceChildren(...keepsakes.map((k) => {
        const c = h('canvas', { class: 'hud-keep', title: k.name });
        this.animateCanvas(c, (ctx, w, hh, t) => drawKeepsake(ctx, k.art, w / 2, hh / 2 + 1, hh * 0.78, t));
        return c;
      }));
    }
    this.hudLeft.classList.add('show');
    this.hudRight.classList.add('show');
  }

  hudVisible(v) { this.hudLeft.classList.toggle('show', v); this.hudRight.classList.toggle('show', v); }

  animateCanvas(c, draw) {
    const fn = (t) => {
      if (!c.isConnected) { this.animated.delete(fn); return; }
      const w = c.clientWidth, hh = c.clientHeight;
      if (!w) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, hh);
      draw(ctx, w, hh, t);
    };
    // Let it attach first.
    setTimeout(() => this.animated.add(fn), 0);
  }

  // ---------- Banner between phases ----------
  async banner(kicker, title, line, ms = 2300) {
    const el = h('div', { class: 'banner' },
      h('div', { class: 'banner-inner' },
        h('div', { class: 'banner-kicker' }, kicker),
        h('div', { class: 'banner-title' }, title),
        line ? h('div', { class: 'banner-line' }, line) : null));
    this.root.append(el);
    await showEl(el);
    await new Promise((res) => {
      const tm = setTimeout(res, ms);
      el.addEventListener('pointerup', () => { clearTimeout(tm); res(); }, { once: true });
    });
    await hideEl(el, 600);
  }

  // ---------- Title ----------
  title(days = 3) {
    return new Promise((resolve) => {
      const btn = h('button', { class: 'btn primary big', type: 'button' }, 'Open the hotel');
      const el = h('div', { class: 'title-screen' },
        h('div', { class: 'title-inner' },
          h('div', { class: 'title-kicker' }, 'A small hotel at the edge of the world'),
          h('h1', { class: 'title-main' }, 'Last Light Hotel'),
          h('p', { class: 'title-sub' }, 'Every guest who climbs the cliff path is the last of something. Make them a room, cook them dinner, and at sunset, listen.'),
          btn,
          h('div', { class: 'title-foot' }, `${word(days)} guests · ${word(days).toLowerCase()} days · about ${days * 4} minutes`)));
      this.root.append(el);
      showEl(el);
      btn.addEventListener('click', async () => { await hideEl(el, 700); resolve(); }, { once: true });
    });
  }

  // ---------- Letter ----------
  letter(guest, { reread = false } = {}) {
    return new Promise((resolve) => {
      const btn = h('button', { class: 'btn primary', type: 'button' }, reread ? 'Back to work' : 'Begin the morning');
      const el = h('div', { class: 'modal-wrap letter-wrap' },
        h('article', { class: 'letter' },
          h('div', { class: 'letter-heading' }, guest.letter.heading),
          h('div', { class: 'letter-to' }, `Arriving today: ${guest.title}`),
          ...guest.letter.body.map((p) => h('p', {}, p)),
          h('div', { class: 'letter-sign' }, guest.letter.signoff),
          h('div', { class: 'letter-notes' },
            h('div', { class: 'notes-title' }, 'Notes for the host'),
            h('ul', {}, ...guest.hostNotes.map((n) => h('li', {}, n)))),
          h('div', { class: 'letter-actions' }, btn)));
      this.root.append(el);
      showEl(el);
      btn.addEventListener('click', async () => { await hideEl(el, 400); resolve(); }, { once: true });
    });
  }

  // ---------- Toast ----------
  toast(text, ms = 3200) {
    const el = h('div', { class: 'toast' }, text);
    this.root.append(el);
    showEl(el);
    setTimeout(() => hideEl(el, 400), ms);
    return el;
  }

  // ---------- Confirm ----------
  confirm(text, yes = 'Yes', no = 'Cancel') {
    return new Promise((resolve) => {
      const y = h('button', { class: 'btn primary', type: 'button' }, yes);
      const n = h('button', { class: 'btn ghost', type: 'button' }, no);
      const el = h('div', { class: 'modal-wrap' }, h('div', { class: 'card confirm' }, h('p', {}, text), h('div', { class: 'row' }, n, y)));
      this.root.append(el);
      showEl(el);
      const done = async (v) => { await hideEl(el, 300); resolve(v); };
      y.addEventListener('click', () => done(true), { once: true });
      n.addEventListener('click', () => done(false), { once: true });
    });
  }

  // ---------- Bottom action bar ----------
  action(label, hint = '') {
    this.clearAction();
    return new Promise((resolve) => {
      const btn = h('button', { class: 'btn primary', type: 'button' }, label, h('span', { class: 'arrow' }));
      const el = h('div', { class: 'action-bar' }, hint ? h('div', { class: 'action-hint' }, hint) : null, btn);
      this.root.append(el);
      showEl(el);
      this.actionEl = el;
      btn.addEventListener('click', () => { this.clearAction(); resolve(); }, { once: true });
    });
  }

  hint(text) {
    this.clearAction();
    const el = h('div', { class: 'action-bar' }, h('div', { class: 'action-hint solo' }, text));
    this.root.append(el); showEl(el); this.actionEl = el;
  }

  clearAction() { if (this.actionEl) { hideEl(this.actionEl, 300); this.actionEl = null; } }

  // ---------- Dish choice ----------
  dishes(guest) {
    return new Promise((resolve) => {
      const cards = guest.dinner.dishes.map((d) => {
        const c = h('canvas', { class: 'dish-art' });
        this.animateCanvas(c, (ctx, w, hh, t) => drawDish(ctx, d.art, w / 2, hh / 2 + 4, Math.min(w * 0.9, hh * 1.5), t));
        const card = h('button', { class: 'dish', type: 'button' }, c, h('div', { class: 'dish-name' }, d.name), h('div', { class: 'dish-desc' }, d.desc));
        card.addEventListener('click', async () => {
          wrap.querySelectorAll('.dish').forEach((x) => x.classList.toggle('picked', x === card));
          await wait(450);
          await hideEl(wrap, 400);
          resolve(d.id);
        }, { once: true });
        return card;
      });
      const wrap = h('div', { class: 'dishes' }, h('div', { class: 'dishes-title' }, `What shall we serve ${guest.short}?`), h('div', { class: 'dish-row' }, ...cards));
      this.root.append(wrap);
      showEl(wrap);
    });
  }

  // ---------- Happiness meter ----------
  meter(score, { big = false } = {}) {
    const fill = h('div', { class: 'meter-fill' });
    const el = h('div', { class: 'meter' + (big ? ' big' : '') }, h('div', { class: 'meter-track' }, fill), h('div', { class: 'meter-sun' }));
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = Math.max(6, score) + '%'; }));
    el.style.setProperty('--glow', (0.25 + score / 140).toFixed(2));
    return el;
  }

  reasonsList(reasons) {
    return h('ul', { class: 'reasons' }, ...reasons.map((r) => h('li', { class: 'r-' + r.kind },
      h('span', { class: 'r-mark' }),
      h('span', { class: 'r-label' }, r.kind === 'missing' ? `Would love: ${r.label.toLowerCase()}` : r.label),
      r.kind !== 'missing' ? h('span', { class: 'r-pts' }, (r.pts > 0 ? '+' : '−') + Math.abs(r.pts)) : null)));
  }

  resultCard(guest, result) {
    return new Promise((resolve) => {
      const btn = h('button', { class: 'btn primary', type: 'button' }, 'Sleep until morning');
      const el = h('div', { class: 'side-card result' },
        h('div', { class: 'card-kicker' }, 'Tonight'),
        h('div', { class: 'card-title' }, `${guest.short} is `, h('em', {}, result.label.toLowerCase())),
        this.meter(result.score, { big: true }),
        this.reasonsList(result.reasons),
        h('div', { class: 'row end' }, btn));
      this.root.append(el);
      showEl(el);
      btn.addEventListener('click', async () => { await hideEl(el, 400); resolve(); }, { once: true });
    });
  }

  keepsakeCard(guest, tip) {
    return new Promise((resolve) => {
      const k = guest.keepsake;
      const c = h('canvas', { class: 'keep-art' });
      this.animateCanvas(c, (ctx, w, hh, t) => drawKeepsake(ctx, k.art, w / 2, hh / 2 + 4, Math.min(w, hh) * 0.82, t));
      const btn = h('button', { class: 'btn primary', type: 'button' }, 'Find it a place');
      const el = h('div', { class: 'modal-wrap' },
        h('div', { class: 'card keepsake' },
          h('div', { class: 'keep-halo' }, c),
          h('div', { class: 'card-kicker' }, `A keepsake from ${guest.short}`),
          h('div', { class: 'card-title' }, k.name),
          h('p', { class: 'keep-desc' }, k.desc),
          h('p', { class: 'keep-effect' }, k.effectText),
          tip ? h('div', { class: 'keep-tip' }, shellIcon(16), ` ${guest.short} also left ${tip} shells on the desk.`) : null,
          h('div', { class: 'row center' }, btn)));
      this.root.append(el);
      showEl(el);
      btn.addEventListener('click', async () => { await hideEl(el, 400); resolve(); }, { once: true });
    });
  }

  endScreen(history, guestsById, onNewGame) {
    const rows = history.map((r) => {
      const g = guestsById(r.guestId);
      return h('li', {}, h('span', { class: 'end-name' }, g.title), h('span', { class: 'end-label' }, r.label), this.meter(r.score));
    });
    const btn = h('button', { class: 'btn ghost', type: 'button' }, 'New game');
    btn.addEventListener('click', onNewGame);
    const el = h('div', { class: 'end-screen' },
      h('div', { class: 'end-inner' },
        h('div', { class: 'title-kicker' }, `${word(history.length)} nights at the edge of the world`),
        h('h1', { class: 'title-main' }, 'Last Light Hotel'),
        h('ul', { class: 'end-list' }, ...rows),
        h('p', { class: 'end-more' }, 'More guests are on their way', h('span', { class: 'dots' }, h('i', {}, '.'), h('i', {}, '.'), h('i', {}, '.'))),
        btn));
    this.root.append(el);
    showEl(el);
  }

  tagChips(tags, { only } = {}) {
    const list = [...tags].filter((t) => TAGS[t] && (!only || only.includes(t)));
    return h('div', { class: 'chips' }, ...list.map((t) => h('span', { class: 'chip', style: { '--c': TAGS[t].color } }, TAGS[t].label)));
  }
}
