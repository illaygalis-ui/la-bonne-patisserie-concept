// Game flow: one day per guest, four phases a day. Saves at every step boundary.
import {
  newState, freshCurrent, totalDays, guestForDay, guestById, roomInfo, computeHappiness,
  buildRoom, toggleItem, isUnlocked, applyKeepsake, tipFor, GUESTS, FURNITURE, SLOTS,
} from './state.js';
import { BUILD_COST, WORLD, TAGS } from './data/hotel.js';
import { saveGame, loadGame, clearGame } from './save.js';
import { Renderer, VIEWS } from './render/renderer.js';
import { drawItemIcon } from './render/furniture.js';
import { Dialogue } from './ui/dialogue.js';
import { Panels } from './ui/panels.js';
import { h, wait, showEl, hideEl, shellIcon } from './ui/dom.js';

const root = document.getElementById('ui');
const canvas = document.getElementById('scene');

let state = loadGame();
const scene = { guest: null, mode: 'idle', hover: -1, selected: -1, dish: null, sparkles: [] };
const renderer = new Renderer(canvas, () => state, scene);
const dialogue = new Dialogue(root, renderer);
const ui = new Panels(root, renderer);

const PHASE_NAMES = {
  title: '', morning: 'Morning', arrival: 'Arrival', placing: 'Arrival', dinner: 'Dinner',
  sunset: 'Sunset', night: 'Night', checkout: 'Morning', end: '',
};
const SPOTS = WORLD.spots;

function persist() {
  saveGame(state);
  ui.updateHud(state, PHASE_NAMES[state.step], totalDays(), state.keepsakes.map((id) => GUESTS.find((g) => g.keepsake.id === id).keepsake));
}

// ---------- camera helpers ----------
const HUD_TOP = () => (window.innerHeight < 520 ? 52 : 74);
const SHORT = () => window.innerHeight < 520;
const DLG_PAD = () => (SHORT() ? 112 : 200);
const DISH_PAD = () => (SHORT() ? 170 : 240);
const BAR_PAD = () => (SHORT() ? 56 : 96);
function look(view, extra = {}, instant = false) {
  renderer.focus(view, { t: HUD_TOP(), b: 16, l: 16, r: 16, ...extra }, instant);
}

// ---------- guest helpers ----------
function placeGuest(id, where, opts = {}) {
  const g = { id, x: 0, y: WORLD.ground, facing: -1, pose: 'stand', alpha: 1, inRoom: null, ...opts };
  if (where === 'door') Object.assign(g, SPOTS.door, { facing: -1 });
  if (where === 'lobby') Object.assign(g, SPOTS.lobby, { facing: 1 });
  if (where === 'terrace') Object.assign(g, SPOTS.terraceSeat, { facing: -1, pose: 'sit' });
  if (typeof where === 'number') g.inRoom = where;
  scene.guest = g;
  return g;
}
function tweenGuest(props, d) {
  const g = scene.guest;
  return new Promise((done) => { g.tween = { e: 0, d, fx: g.x, fa: g.alpha, x: props.x, a: props.a, done }; });
}
async function walkGuest(x, d) {
  const g = scene.guest;
  g.facing = x < g.x ? -1 : 1;
  await tweenGuest({ x }, d);
}
async function fadeGuest(a, d = 0.6) { await tweenGuest({ a }, d); }

// ---------- room hit areas (DOM, positioned over the canvas every frame) ----------
const roomHits = SLOTS.map((slot, i) => {
  const label = h('div', { class: 'room-label' });
  const el = h('button', { class: 'room-hit', type: 'button', 'aria-label': `Room ${slot.numeral}: ${slot.name}` }, label);
  el.addEventListener('pointerenter', () => { scene.hover = i; });
  el.addEventListener('pointerleave', () => { if (scene.hover === i) scene.hover = -1; });
  el.addEventListener('click', () => roomClick?.(i));
  return { el, label };
});
root.prepend(...roomHits.map((r) => r.el));
let roomClick = null;
renderer.frameHooks.add(() => {
  const on = scene.mode === 'build' || scene.mode === 'place';
  roomHits.forEach(({ el }, i) => {
    el.classList.toggle('on', on);
    if (!on) return;
    const r = renderer.roomScreenRect(i);
    el.style.transform = `translate(${r.x}px, ${r.y}px)`;
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
  });
});

function refreshRoomLabels() {
  const guest = guestForDay(state.day);
  roomHits.forEach(({ label }, i) => {
    label.replaceChildren();
    label.className = 'room-label';
    const r = state.rooms[i];
    if (scene.mode === 'build') {
      if (!r.built) { label.classList.add('build'); label.append('Build · ', String(BUILD_COST), shellIcon(13)); }
      else { label.classList.add('subtle'); label.append(`${SLOTS[i].numeral} · ${SLOTS[i].name}`); }
    } else if (scene.mode === 'place') {
      if (!r.built) { label.classList.add('subtle'); label.append('Not built'); }
      else {
        const res = computeHappiness(state, guest, i, null);
        label.classList.add('score');
        label.append(ui.meter(res.score), h('span', {}, res.label));
      }
    }
  });
}

// ---------- side drawer ----------
let drawerEl = null;
function drawerWidth() { return Math.min(380, Math.max(270, window.innerWidth * 0.36)); }
function openDrawer(content) {
  if (!drawerEl) {
    drawerEl = h('aside', { class: 'drawer' });
    root.append(drawerEl);
    showEl(drawerEl);
  }
  drawerEl.style.width = drawerWidth() + 'px';
  drawerEl.replaceChildren(...content);
}
function closeDrawer() { if (drawerEl) { hideEl(drawerEl, 350); drawerEl = null; } }

// ---------- Morning: build & furnish ----------
function furnishDrawer(i) {
  const guest = guestForDay(state.day);
  const r = state.rooms[i];
  const slot = SLOTS[i];
  const info = roomInfo(state, i, { guest });
  const content = [
    h('div', { class: 'drawer-head' },
      h('div', { class: 'card-kicker' }, `Room ${slot.numeral}`),
      h('div', { class: 'card-title' }, slot.name),
      h('p', { class: 'drawer-note' }, slot.note),
      ui.tagChips(info.tags)),
  ];
  if (!r.built) {
    const can = state.shells >= BUILD_COST;
    const b = h('button', { class: 'btn primary', type: 'button', disabled: !can }, `Build this room · ${BUILD_COST}`, shellIcon(15));
    b.addEventListener('click', () => {
      if (buildRoom(state, i)) { sparkle(i); persist(); openFurnish(i); refreshRoomLabels(); }
    });
    content.push(h('div', { class: 'drawer-empty' },
      h('p', {}, 'Bare beams and a dust sheet. With a little work this could be somebody\'s favourite room.'),
      b, can ? null : h('p', { class: 'muted' }, 'Not enough shells yet. Guests leave a few when they go.')));
  } else {
    const fit = computeHappiness(state, guest, i, null);
    content.push(h('div', { class: 'fit' },
      h('div', { class: 'fit-head' }, h('span', {}, `Fit for ${guest.short}`), h('em', {}, fit.label)),
      ui.meter(fit.score),
      ui.reasonsList(fit.reasons)));
    const grid = h('div', { class: 'items' });
    for (const item of FURNITURE) {
      const placed = r.items.includes(item.id);
      const unlocked = isUnlocked(state, item);
      const afford = state.shells >= item.cost;
      const icon = h('canvas', { class: 'item-icon' });
      const card = h('button', {
        class: 'item' + (placed ? ' placed' : '') + (!unlocked ? ' locked' : '') + (!placed && unlocked && !afford ? ' poor' : ''),
        type: 'button', disabled: !unlocked || (!placed && !afford), title: item.desc,
      },
      icon,
      h('div', { class: 'item-text' },
        h('div', { class: 'item-name' }, item.name),
        h('div', { class: 'item-tags' }, item.tags.filter((t) => t !== 'muffled').map((t) => TAGS[t].label).join(' · ')),
        h('div', { class: 'item-meta' }, !unlocked ? 'Needs a keepsake' : placed ? 'Placed · tap to remove' : h('span', {}, String(item.cost), shellIcon(12)))));
      card.addEventListener('click', () => {
        const res = toggleItem(state, i, item.id);
        if (res) { if (res === 'added') sparkle(i); persist(); openFurnish(i); refreshRoomLabels(); }
      });
      grid.append(card);
      requestAnimationFrame(() => drawItemIcon(icon, item.id));
    }
    content.push(h('div', { class: 'section-title' }, 'Furnish'), grid);
  }
  const done = h('button', { class: 'btn ghost', type: 'button' }, 'Back to the hotel');
  done.addEventListener('click', () => selectRoom(-1));
  content.push(h('div', { class: 'drawer-foot' }, done));
  return content;
}

function openFurnish(i) {
  const scroll = drawerEl?.scrollTop || 0;
  openDrawer(furnishDrawer(i));
  if (drawerEl) drawerEl.scrollTop = scroll;
}

function sparkle(i) {
  scene.sparkles.push({ x: WORLD.room.x0 + i * WORLD.room.w + WORLD.room.w / 2, y: WORLD.room.y + 70, age: 0, life: 0.9 });
}

function selectRoom(i) {
  scene.selected = i;
  if (i < 0) {
    closeDrawer();
    look(VIEWS.hotel, { b: BAR_PAD() });
    return;
  }
  if (drawerEl) drawerEl.scrollTop = 0;
  openFurnish(i);
  look(VIEWS.room(i), { r: drawerWidth() + 28, b: BAR_PAD(), l: 24 });
}

async function stepMorning() {
  const guest = guestForDay(state.day);
  renderer.setSky('dawn', 3);
  scene.guest = null; scene.dish = null;
  look(VIEWS.hotel, { b: BAR_PAD() });
  persist();
  await ui.banner(`Day ${state.day}`, 'Morning', state.day === 1 ? 'The sea is calm. A letter waits on the desk.' : 'A new letter waits on the desk.');
  if (!state.current.letterSeen) {
    await ui.letter(guest);
    state.current.letterSeen = true;
    persist();
    if (state.day === 1) ui.toast('Tap a room to furnish it, or an empty one to build. Everything can be moved until the doors open.', 6500);
  }
  scene.mode = 'build';
  refreshRoomLabels();
  roomClick = (i) => selectRoom(scene.selected === i ? -1 : i);
  ui.letterBtn.style.display = '';
  ui.letterBtn.onclick = () => ui.letter(guest, { reread: true });
  await ui.action(`Open the doors for ${guest.short}`, 'Furnish a room to suit today\'s guest');
  ui.letterBtn.style.display = 'none';
  selectRoom(-1);
  scene.mode = 'idle'; roomClick = null;
  state.step = 'arrival';
  persist();
}

// ---------- Arrival ----------
async function stepArrival() {
  const guest = guestForDay(state.day);
  renderer.setSky('day', 3);
  look(VIEWS.lobby, { b: DLG_PAD() });
  placeGuest(guest.id, 'door');
  persist();
  await ui.banner(`Day ${state.day}`, 'Arrival', `${guest.title} is climbing the cliff path.`);
  await walkGuest(SPOTS.lobby.x, guest.art.kind === 'dragon' ? 2.6 : 3.2);
  scene.guest.facing = 1;
  await wait(300);
  await dialogue.play(guest.arrival, { guest });
  state.step = 'placing';
  persist();
}

async function stepPlacing() {
  const guest = guestForDay(state.day);
  renderer.setSky('day', 1.5);
  if (!scene.guest || scene.guest.inRoom != null) placeGuest(guest.id, 'lobby');
  scene.mode = 'place';
  refreshRoomLabels();
  look(VIEWS.hotel, { b: BAR_PAD() });
  ui.hint(`Choose a room for ${guest.short}`);
  const choice = await new Promise((resolve) => {
    roomClick = (i) => {
      scene.selected = i;
      const r = state.rooms[i];
      const slot = SLOTS[i];
      if (!r.built) {
        openDrawer([h('div', { class: 'drawer-head' }, h('div', { class: 'card-kicker' }, `Room ${slot.numeral}`), h('div', { class: 'card-title' }, slot.name), h('p', { class: 'drawer-note' }, 'Still bare beams and dust sheets. It can be built tomorrow morning.'))]);
        look(VIEWS.room(i), { r: drawerWidth() + 28, b: BAR_PAD(), l: 24 });
        return;
      }
      const res = computeHappiness(state, guest, i, null);
      const give = h('button', { class: 'btn primary', type: 'button' }, `Give ${guest.short} this room`);
      const back = h('button', { class: 'btn ghost', type: 'button' }, 'Keep looking');
      give.addEventListener('click', () => resolve(i), { once: true });
      back.addEventListener('click', () => { scene.selected = -1; closeDrawer(); look(VIEWS.hotel, { b: BAR_PAD() }); });
      openDrawer([
        h('div', { class: 'drawer-head' },
          h('div', { class: 'card-kicker' }, `Room ${slot.numeral}`),
          h('div', { class: 'card-title' }, slot.name),
          ui.tagChips(roomInfo(state, i, { guest }).tags)),
        h('div', { class: 'fit' }, h('div', { class: 'fit-head' }, h('span', {}, `${guest.short} would feel`), h('em', {}, res.label)), ui.meter(res.score), ui.reasonsList(res.reasons)),
        h('p', { class: 'muted small' }, 'Dinner on the terrace will add to this tonight.'),
        h('div', { class: 'drawer-foot col' }, give, back),
      ]);
      look(VIEWS.room(i), { r: drawerWidth() + 28, b: BAR_PAD(), l: 24 });
    };
  });
  roomClick = null;
  closeDrawer();
  ui.clearAction();
  scene.mode = 'idle'; scene.selected = -1;
  state.current.room = choice;
  persist();
  // the guest heads upstairs
  await fadeGuest(0, 0.6);
  placeGuest(guest.id, choice, { alpha: 0 });
  look(VIEWS.room(choice), { b: DLG_PAD() });
  await wait(500);
  await fadeGuest(1, 0.7);
  const fit = computeHappiness(state, guest, choice, null).score;
  const line = fit >= 72 ? guest.settle.great : fit >= 52 ? guest.settle.good : guest.settle.ok;
  await dialogue.play([line], { guest });
  state.step = 'dinner';
  persist();
}

// ---------- Dinner ----------
async function stepDinner() {
  const guest = guestForDay(state.day);
  renderer.setSky('golden', 3.5);
  placeGuest(guest.id, 'terrace', guest.art.kind === 'dragon' ? { pose: 'stand', x: SPOTS.terraceSeat.x - 14, s: 0.85 } : {});
  scene.dish = state.current.dish ? { guest: guest.id, id: state.current.dish } : null;
  look(VIEWS.terrace, { b: DISH_PAD() });
  persist();
  await ui.banner(`Day ${state.day}`, 'Dinner', 'The terrace table is laid for two.');
  if (!state.current.dish) {
    await dialogue.play([guest.dinner.intro], { guest });
    const pick = await ui.dishes(guest);
    state.current.dish = pick;
    scene.dish = { guest: guest.id, id: pick };
    scene.sparkles.push({ x: 714, y: WORLD.ground - 36, age: 0, life: 0.8 });
    persist();
    await wait(500);
  }
  await dialogue.play([guest.dinner.reactions[state.current.dish]], { guest });
  state.step = 'sunset';
  persist();
}

// ---------- Sunset ----------
async function stepSunset() {
  const guest = guestForDay(state.day);
  renderer.setSky('sunset', 4);
  placeGuest(guest.id, 'terrace', guest.art.kind === 'dragon' ? { pose: 'stand', x: SPOTS.terraceSeat.x - 14, s: 0.85 } : {});
  scene.dish = null;
  look(VIEWS.sunset, { b: DLG_PAD() });
  persist();
  await ui.banner(`Day ${state.day}`, 'Sunset', `${guest.short} has a story to tell.`);
  await dialogue.play(guest.story, { guest, style: 'story' });
  // night falls; the guest goes up to bed
  ui.hudVisible(false);
  renderer.setSky('night', 4.5);
  await fadeGuest(0, 1.2);
  placeGuest(guest.id, state.current.room, { pose: 'sleep', alpha: 0 });
  look(VIEWS.overview, { b: 20 });
  await fadeGuest(1, 1.5);
  await wait(1800);
  const res = computeHappiness(state, guest, state.current.room, state.current.dish);
  state.history = state.history.filter((r) => r.guestId !== guest.id);
  state.history.push({ guestId: guest.id, room: state.current.room, dish: state.current.dish, score: res.score, label: res.label });
  state.step = 'night';
  persist();
}

async function stepNight() {
  const guest = guestForDay(state.day);
  renderer.setSky('night', 1);
  placeGuest(guest.id, state.current.room, { pose: 'sleep' });
  const narrow = window.innerWidth < 900;
  look(VIEWS.night, narrow ? { r: drawerWidth() + 20 } : { r: 390 });
  ui.hudVisible(true);
  persist();
  const res = computeHappiness(state, guest, state.current.room, state.current.dish);
  await ui.resultCard(guest, res);
  state.day += 1;
  state.step = 'checkout';
  persist();
}

// ---------- Checkout (the next morning) ----------
async function stepCheckout() {
  const guest = guestForDay(state.day - 1);
  const record = state.history.find((r) => r.guestId === guest.id);
  renderer.setSky('dawn', 3);
  placeGuest(guest.id, 'lobby');
  scene.guest.facing = -1;
  look(VIEWS.lobby, { b: DLG_PAD() });
  persist();
  const last = state.day > totalDays();
  await ui.banner(last ? 'The last morning' : `Day ${state.day}`, 'Farewell', `${guest.short} is ready to leave.`);
  await dialogue.play(guest.farewell, { guest });
  const already = state.keepsakes.includes(guest.keepsake.id);
  const tip = applyKeepsake(state, guest, record);
  persist();
  if (!already) await ui.keepsakeCard(guest, tip);
  await walkGuest(SPOTS.door.x + 40, 2.6);
  await fadeGuest(0, 0.5);
  scene.guest = null;
  state.current = freshCurrent();
  state.step = last ? 'end' : 'morning';
  persist();
}

// ---------- End ----------
async function stepEnd() {
  scene.guest = null;
  renderer.setSky('night', 4);
  look(VIEWS.night, { t: 20, b: 20, r: Math.min(500, window.innerWidth * 0.55) });
  ui.hudVisible(false);
  saveGame(state);
  ui.endScreen(state.history.map((r) => ({ ...r, label: r.label })), guestById, () => newGame());
}

// ---------- New game / menu ----------
async function newGame(ask = false) {
  if (ask && !(await ui.confirm('Start a new game? This hotel\'s progress will be forgotten.', 'Start over', 'Keep playing'))) return;
  clearGame();
  location.reload();
}

ui.menuBtn.addEventListener('click', async () => {
  const items = [
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { close(); newGame(true); } }, 'New game'),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => close() }, 'Continue'),
  ];
  const el = h('div', { class: 'menu' }, h('div', { class: 'card-kicker' }, 'Last Light Hotel'), ...items);
  const shade = h('div', { class: 'menu-shade', onclick: () => close() });
  root.append(shade, el);
  showEl(el); showEl(shade);
  function close() { hideEl(el, 250); hideEl(shade, 250); }
});

// ---------- Boot ----------
const STEPS = {
  morning: stepMorning, arrival: stepArrival, placing: stepPlacing, dinner: stepDinner,
  sunset: stepSunset, night: stepNight, checkout: stepCheckout,
};
const SKY_FOR = { title: 'sunset', morning: 'dawn', arrival: 'day', placing: 'day', dinner: 'golden', sunset: 'sunset', night: 'night', checkout: 'dawn', end: 'night' };

async function boot() {
  try { await Promise.race([document.fonts.ready, wait(2500)]); } catch (e) { /* fonts are a nicety */ }
  const fresh = !state || state.step === 'title';
  if (!state) state = newState();
  renderer.setSky(SKY_FOR[state.step] || 'dawn', 0);
  look(VIEWS.overview, {}, true);
  renderer.start();
  document.body.classList.add('ready');
  if (fresh) {
    ui.hudVisible(false);
    look(VIEWS.overview, { t: 10, b: 10, l: Math.min(560, window.innerWidth * 0.4) }, true);
    await ui.title(totalDays());
    state.step = 'morning';
    persist();
  } else {
    persist();
    if (state.step !== 'end') ui.toast('Welcome back. The hotel kept your place.', 2600);
  }
  while (state.step !== 'end') {
    const fn = STEPS[state.step];
    if (!fn) { state.step = 'morning'; continue; }
    await fn();
  }
  await stepEnd();
}

// Test hook: lets automated checks read state without poking the UI.
window.__llh = { get state() { return state; }, renderer, scene };

boot();
