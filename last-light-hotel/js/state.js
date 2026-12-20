// Game state, room tags and the happiness model. No DOM or canvas code in here.

import { GUESTS } from './data/guests.js';
import { FURNITURE, SLOTS, START_SHELLS, BUILD_COST, furnitureById } from './data/hotel.js';
import { clamp } from './render/util.js';

export const SAVE_VERSION = 1;

export function newState() {
  return {
    v: SAVE_VERSION,
    day: 1,
    step: 'title',
    shells: START_SHELLS,
    rooms: SLOTS.map((s) => ({ built: !!s.startBuilt, items: [...(s.startItems || [])], ember: false })),
    current: freshCurrent(),
    history: [],
    keepsakes: [],
    effects: {},
  };
}

export function freshCurrent() {
  return { room: null, dish: null, letterSeen: false };
}

export const totalDays = () => GUESTS.length;
export const guestForDay = (day) => GUESTS[day - 1] || null;
export const guestById = (id) => GUESTS.find((g) => g.id === id);

// ---------- Building & furnishing ----------

export function isUnlocked(state, item) {
  return !item.unlock || !!state.effects[item.unlock];
}

export function buildRoom(state, i) {
  const r = state.rooms[i];
  if (r.built || state.shells < BUILD_COST) return false;
  r.built = true;
  state.shells -= BUILD_COST;
  return true;
}

export function toggleItem(state, i, id) {
  const r = state.rooms[i];
  const item = furnitureById(id);
  if (!r.built || !item) return false;
  const has = r.items.includes(id);
  if (has) {
    r.items = r.items.filter((x) => x !== id);
    state.shells += item.cost; // full refund: rearranging should feel free
    return 'removed';
  }
  if (!isUnlocked(state, item) || state.shells < item.cost) return false;
  r.items.push(id);
  state.shells -= item.cost;
  return 'added';
}

// ---------- Room tags ----------

export function neighbours(state, i) {
  return [i - 1, i + 1].filter((n) => n >= 0 && n < state.rooms.length && state.rooms[n].built);
}

export const isEndRoom = (i) => i === 0 || i === SLOTS.length - 1;

// Is the room hot right now: either ember-marked, or the current guest radiates heat from it.
function radiatesHeat(state, i, guest) {
  if (state.rooms[i].ember) return true;
  return !!(guest && guest.aura && guest.aura.includes('heat') && state.current.room === i);
}

export function roomInfo(state, i, { guest = null, self = null } = {}) {
  const r = state.rooms[i];
  const slot = SLOTS[i];
  const tags = new Set(r.built ? slot.tags : []);
  const items = r.built ? r.items.map(furnitureById).filter(Boolean) : [];
  items.forEach((it) => it.tags.forEach((t) => tags.add(t)));
  const hot = r.built && (self ? !!r.ember : radiatesHeat(state, i, guest));
  if (hot) { tags.add('hot'); tags.add('warm'); }
  const noiseWhy = [];
  if (slot.tags.includes('noisy')) noiseWhy.push(slot.noiseWhy || 'noise');
  const emits = [];
  if (items.some((it) => it.emits === 'crackle')) emits.push('a crackling fire');
  if (hot) emits.push('warm, ticking stones');
  return {
    built: r.built,
    tags,
    items,
    hot,
    noiseWhy,
    emitsNoise: emits.length > 0,
    emitsHeat: hot,
    emitWhy: emits,
    flammable: items.filter((it) => it.tags.includes('flammable')),
  };
}

// ---------- Happiness ----------

export function computeHappiness(state, guest, i, dishId = null) {
  const info = roomInfo(state, i, { self: guest });
  const reasons = [];
  let score = guest.base ?? 30;
  const add = (label, pts, kind) => { reasons.push({ label, pts, kind }); score += pts; };

  for (const n of guest.needs || []) {
    if (info.tags.has(n.tag)) add(n.label, n.pts, 'plus');
    else reasons.push({ label: n.label, pts: 0, kind: 'missing' });
  }
  for (const l of guest.likes || []) if (info.tags.has(l.tag)) add(l.label, l.pts, 'plus');
  for (const d of guest.dislikes || []) {
    const count = d.perItem ? info.items.filter((it) => it.tags.includes(d.tag)).length : (info.tags.has(d.tag) ? 1 : 0);
    if (count) {
      const names = d.perItem ? info.items.filter((it) => it.tags.includes(d.tag)).map((it) => it.name.toLowerCase()) : [];
      add(names.length ? `${d.label} (${names.join(', ')})` : d.label, d.pts * count, 'minus');
    }
  }

  const p = guest.placement || {};
  const muffle = info.tags.has('muffled') ? 0.5 : 1;
  if (p.endRoom && isEndRoom(i)) add('The far end of the hall', p.endRoom, 'plus');
  if (p.noiseOwn && info.noiseWhy.length) add(`Noisy room: ${info.noiseWhy.join(', ')}`, Math.round(p.noiseOwn * muffle), 'minus');
  if (p.heatOwn && state.rooms[i].ember) add('The stones here are still dragon-warm', p.heatOwn, 'minus');
  for (const n of neighbours(state, i)) {
    const ni = roomInfo(state, n, { self: guest });
    const name = `Room ${SLOTS[n].numeral}`;
    if (p.noiseNeighbour && ni.emitsNoise) add(`Noise next door: ${ni.emitWhy.join(' and ')} in ${name}`, Math.round(p.noiseNeighbour * muffle), 'minus');
    if (p.heatNeighbour && ni.emitsHeat) add(`Too warm: ${name} is ember-hot`, p.heatNeighbour, 'minus');
    if (p.flammableNeighbour && ni.flammable.length) {
      add(`Worried about the ${ni.flammable.map((f) => f.name.toLowerCase()).join(', ')} in ${name}`, Math.max(-12, p.flammableNeighbour * ni.flammable.length), 'minus');
    }
  }

  if (dishId) {
    const dish = guest.dinner.dishes.find((d) => d.id === dishId);
    if (dishId === guest.dinner.favourite) add(`Dinner: ${dish.name}, a favourite`, 15, 'plus');
    else if (dishId === guest.dinner.dislike) add(`Dinner: ${dish.name}`, -8, 'minus');
    else add(`Dinner: ${dish.name}`, 4, 'plus');
  }

  score = clamp(Math.round(score), 5, 100);
  return { score, reasons, label: happinessLabel(score) };
}

export function happinessLabel(score) {
  if (score >= 90) return 'Glowing';
  if (score >= 75) return 'Delighted';
  if (score >= 60) return 'Happy';
  if (score >= 45) return 'Content';
  return 'Settling in';
}

export const tipFor = (score) => 3 + Math.round(score / 20);

// Apply a departing guest's keepsake. Idempotent so a refresh mid-checkout is safe.
export function applyKeepsake(state, guest, record) {
  const k = guest.keepsake;
  if (!k || state.keepsakes.includes(k.id)) return 0;
  state.keepsakes.push(k.id);
  if (k.effect) state.effects[k.effect] = true;
  if (guest.leavesMark === 'ember' && record && record.room != null) state.rooms[record.room].ember = true;
  const tip = tipFor(record ? record.score : 50);
  state.shells += tip;
  return tip;
}

export { FURNITURE, SLOTS, GUESTS };
