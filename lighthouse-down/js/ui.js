// DOM screens and HUD: title, HUD, tutorial hints, banners, upgrade cards, end screen.
import { CONFIG as C } from './config.js';
import { UPGRADES } from './game.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game, audio, persist) {
    this.game = game;
    this.audio = audio;
    this.persist = persist;
    this.el = {
      title: $('title-screen'), hud: $('hud'), hint: $('hint'), banner: $('banner'),
      upgrade: $('upgrade-screen'), cards: $('cards'), end: $('end-screen'),
      clockTime: $('clock-time'), clockAmpm: $('clock-ampm'), nightBar: $('night-fill'),
      oilFill: $('oil-fill'), oilBox: $('oil'), saved: $('saved-count'), buoys: $('buoys'),
      foghorn: $('foghorn'), foghornCount: $('foghorn-count'), lifeboat: $('lifeboat'), lifeboatCount: $('lifeboat-count'),
      best: $('title-best'), outage: $('outage'),
    };
    this.hintTimer = null;
    this.bannerTimer = null;
    this.lastSaved = -1;
    this.lastSunk = -1;
    this.buildBuoys();
    this.bindSettings();
    $('start-btn').addEventListener('click', () => this.onStart());
    $('again-btn').addEventListener('click', () => this.onStart());
    this.el.foghorn.addEventListener('click', () => game.useFoghorn());
    this.refreshTitle();
  }

  buildBuoys() {
    this.el.buoys.innerHTML = '';
    for (let i = 0; i < C.rules.maxSinkings; i++) {
      const b = document.createElement('i');
      b.className = 'buoy';
      this.el.buoys.appendChild(b);
    }
  }

  bindSettings() {
    const s = this.game.saveData.settings;
    for (const btn of document.querySelectorAll('[data-setting]')) {
      const key = btn.dataset.setting;
      const sync = () => { btn.setAttribute('aria-pressed', String(!!s[key])); btn.querySelector('b').textContent = s[key] ? 'On' : 'Off'; };
      sync();
      btn.addEventListener('click', () => {
        s[key] = !s[key];
        sync();
        if (key === 'sound') this.audio.setEnabled(s.sound);
        this.audio.click();
        this.persist();
      });
    }
  }

  refreshTitle() {
    const sd = this.game.saveData;
    this.el.best.innerHTML = sd.best > 0
      ? `Best night <strong>${sd.best}</strong> ${sd.best === 1 ? 'ship' : 'ships'} saved`
      : 'No nights kept yet';
  }

  onStart() {
    this.audio.init();
    this.audio.setEnabled(this.game.saveData.settings.sound);
    this.audio.click();
    this.el.title.classList.add('hidden');
    this.el.end.classList.add('hidden');
    this.el.end.classList.remove('show');
    this.el.hud.classList.remove('hidden');
    $('abilities').classList.remove('hidden');
    this.game.start();
    this.lastSaved = -1; this.lastSunk = -1;
    this.update(true);
  }

  // events from the game
  on(type, data) {
    switch (type) {
      case 'hint': return this.showHint(data.text, data.fade);
      case 'banner': return this.showBanner(data.text, data.sub, data.tone);
      case 'upgrade': return this.showUpgrade(data.options);
      case 'upgradeDone': return this.hideUpgrade();
      case 'lampOut': this.el.outage.classList.add('show'); return;
      case 'lampOn': this.el.outage.classList.remove('show'); return;
      case 'sink': {
        const left = data.left;
        if (left > 0) this.showBanner(left === 1 ? 'One more and the night is lost' : `${left} lifebuoys left`, '', 'bad');
        return;
      }
      case 'end': return this.showEnd(data);
      case 'save': return this.persist();
      case 'collect': this.el.oilBox.classList.remove('gain'); void this.el.oilBox.offsetWidth; this.el.oilBox.classList.add('gain'); return;
      default: return;
    }
  }

  showHint(text, fade) {
    const h = this.el.hint;
    clearTimeout(this.hintTimer);
    if (!text) { h.classList.remove('show'); return; }
    h.classList.remove('show');
    void h.offsetWidth;
    h.textContent = text;
    h.classList.add('show');
    if (fade) this.hintTimer = setTimeout(() => h.classList.remove('show'), fade * 1000);
  }

  showBanner(text, sub, tone = 'info') {
    const b = this.el.banner;
    clearTimeout(this.bannerTimer);
    b.className = 'banner tone-' + tone;
    b.innerHTML = `<div class="banner-title">${text}</div>${sub ? `<div class="banner-sub">${sub}</div>` : ''}`;
    void b.offsetWidth;
    b.classList.add('show');
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), sub ? 3600 : 2200);
  }

  showUpgrade(options) {
    const wrap = this.el.cards;
    wrap.innerHTML = '';
    options.forEach((key, i) => {
      const u = UPGRADES[key];
      const card = document.createElement('button');
      card.className = 'card';
      card.style.setProperty('--i', i);
      card.innerHTML = `<canvas width="120" height="120"></canvas><span class="card-key">${i + 1}</span><span class="card-name">${u.name}</span><span class="card-text">${u.text}</span>`;
      drawIcon(card.querySelector('canvas'), key);
      card.addEventListener('click', (e) => { e.stopPropagation(); this.game.chooseUpgrade(key); });
      wrap.appendChild(card);
    });
    this.el.upgrade.classList.remove('hidden');
    document.body.classList.add('upgrading');
    requestAnimationFrame(() => this.el.upgrade.classList.add('show'));
  }

  hideUpgrade() {
    this.el.upgrade.classList.remove('show');
    document.body.classList.remove('upgrading');
    setTimeout(() => { if (!this.game.upgradeOpen) this.el.upgrade.classList.add('hidden'); }, 450);
  }

  pickCard(i) {
    const g = this.game;
    if (g.upgradeOpen && g.upgradeOpen[i]) g.chooseUpgrade(g.upgradeOpen[i]);
  }

  showEnd(sum) {
    this.el.hud.classList.add('hidden');
    $('abilities').classList.add('hidden');
    this.showHint('');
    this.el.outage.classList.remove('show');
    const e = this.el.end;
    const dawn = sum.result === 'dawn';
    e.classList.toggle('lost', !dawn);
    $('end-kicker').textContent = dawn ? '6:00 am · the storm has passed' : `${sum.clock.time} ${sum.clock.ampm.toLowerCase()} · the storm wins`;
    $('end-title').textContent = dawn ? 'Dawn' : 'Five ships lost';
    $('end-line').textContent = dawn
      ? (sum.saved === 0 ? 'The light held, but no ship made harbour.' : sum.sunk === 0 ? 'Not a single ship lost. The harbour will talk about this night for years.' : 'The light held until morning.')
      : 'The rocks took more than the harbour could bear.';
    $('end-saved').textContent = sum.saved;
    $('end-lost').textContent = sum.sunk;
    $('end-best').textContent = sum.best;
    $('end-newbest').classList.toggle('hidden', !sum.newBest || sum.saved === 0);
    e.classList.remove('hidden');
    requestAnimationFrame(() => e.classList.add('show'));
    this.refreshTitle();
  }

  // per-frame HUD
  update(force = false) {
    const g = this.game;
    if (g.state === 'title') return;
    const c = g.clock;
    if (force || c.time !== this.lastClock) {
      this.lastClock = c.time;
      this.el.clockTime.textContent = c.time;
      this.el.clockAmpm.textContent = c.ampm;
      this.el.nightBar.style.transform = `scaleX(${g.progress})`;
    }
    const oil = g.oil / C.oil.max;
    this.el.oilFill.style.transform = `scaleX(${Math.max(0, oil)})`;
    this.el.oilBox.classList.toggle('low', g.oil < C.oil.lowWarning && g.outage <= 0);
    this.el.oilBox.classList.toggle('out', g.outage > 0);
    this.el.oilBox.classList.toggle('focus', g.beam.focus > 0.3);
    if (g.outage > 0) this.el.outage.querySelector('span').textContent = Math.ceil(g.outage);
    if (force || g.saved !== this.lastSaved) {
      if (this.lastSaved >= 0 && g.saved > this.lastSaved) { this.el.saved.classList.remove('pop'); void this.el.saved.offsetWidth; this.el.saved.classList.add('pop'); }
      this.lastSaved = g.saved;
      this.el.saved.textContent = g.saved;
    }
    if (force || g.sunk !== this.lastSunk) {
      this.lastSunk = g.sunk;
      [...this.el.buoys.children].forEach((b, i) => b.classList.toggle('lost', i >= C.rules.maxSinkings - g.sunk));
    }
    const fh = g.mods.foghorns, lb = g.mods.lifeboats;
    this.el.foghorn.classList.toggle('hidden', fh <= 0);
    this.el.foghornCount.textContent = fh;
    this.el.lifeboat.classList.toggle('hidden', lb <= 0);
    this.el.lifeboatCount.textContent = lb;
  }
}

// Small gold line icons for the upgrade cards, drawn with canvas.
function drawIcon(cv, key) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 120, 120);
  g.translate(60, 60);
  g.strokeStyle = '#f3c97a';
  g.fillStyle = 'rgba(243,201,122,0.18)';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, 56);
  glow.addColorStop(0, 'rgba(255,200,120,0.25)');
  glow.addColorStop(1, 'rgba(255,200,120,0)');
  g.save(); g.fillStyle = glow; g.fillRect(-60, -60, 120, 120); g.restore();
  const path = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  if (key === 'wide') {
    path([[-38, 0], [34, -30], [34, 30]], true); g.fill(); g.stroke();
    g.setLineDash([3, 5]); path([[-38, 0], [40, -42]]); g.stroke(); path([[-38, 0], [40, 42]]); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(-38, 0, 6, 0, 6.3); g.fillStyle = '#f3c97a'; g.fill();
  } else if (key === 'frugal') {
    g.beginPath(); g.moveTo(0, -36); g.bezierCurveTo(16, -14, 18, 2, 0, 10); g.bezierCurveTo(-18, 2, -16, -14, 0, -36); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -18); g.bezierCurveTo(6, -8, 6, 0, 0, 3); g.bezierCurveTo(-6, 0, -6, -8, 0, -18); g.stroke();
    path([[0, 10], [0, 22]]); g.stroke();
    g.beginPath(); g.ellipse(0, 30, 26, 8, 0, 0, 6.3); g.stroke();
  } else if (key === 'steady') {
    g.beginPath(); g.ellipse(0, 0, 40, 40, 0, 0, 6.3); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 40, 16, 0, 0, 6.3); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 16, 40, 0, 0, 6.3); g.stroke();
    g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.fillStyle = '#f3c97a'; g.fill();
  } else if (key === 'foghorn') {
    path([[-34, -8], [-14, -8], [14, -26], [14, 26], [-14, 8], [-34, 8]], true); g.fill(); g.stroke();
    for (const r of [24, 34, 44]) { g.beginPath(); g.arc(4, 0, r, -0.6, 0.6); g.stroke(); }
  } else if (key === 'lifeboat') {
    g.beginPath(); g.arc(0, -6, 26, 0, 6.3); g.stroke();
    g.beginPath(); g.arc(0, -6, 14, 0, 6.3); g.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; path([[Math.cos(a) * 14, -6 + Math.sin(a) * 14], [Math.cos(a) * 26, -6 + Math.sin(a) * 26]]); g.stroke(); }
    path([[-40, 30], [40, 30]]); g.stroke();
    g.beginPath(); g.moveTo(-40, 38); g.quadraticCurveTo(-20, 32, 0, 38); g.quadraticCurveTo(20, 44, 40, 38); g.stroke();
  }
}
