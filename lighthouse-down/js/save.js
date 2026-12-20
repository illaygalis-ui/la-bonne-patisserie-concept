// Best score and settings, kept in localStorage.
const KEY = 'lighthouse-down/v1';

const DEFAULTS = {
  best: 0,
  bestClock: null,
  nights: 0,
  settings: { sound: true, shake: true, flashes: true },
};

export function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return structuredClone(DEFAULTS);
    return { ...structuredClone(DEFAULTS), ...raw, settings: { ...DEFAULTS.settings, ...(raw.settings || {}) } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode or storage full: the game still works */
  }
}
