// Save/load to localStorage. The whole game state is small, plain JSON.

import { SAVE_VERSION } from './state.js';

const KEY = 'lastLightHotel.save';

export function saveGame(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: play on without saving */ }
}

export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === SAVE_VERSION && Array.isArray(s.rooms)) return s;
  } catch (e) { /* corrupt save: start fresh */ }
  return null;
}

export function clearGame() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}
