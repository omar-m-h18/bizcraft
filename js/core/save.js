// localStorage persistence. Keep it boring, versioned, and defensive:
// a corrupted or old save never crashes the game.

export const SAVE_KEY = 'bizcraft-save-v1';
export const SAVE_VERSION = 1;

export function defaultSave() {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    coins: 0,
    totalEarned: 0,
    totalPlays: 0,
    progress: {},
    mastery: {},
    businesses: {
      truck: { level: 0 },
      bookshop: { level: 0 },
      laundromat: { level: 0 },
    },
    settings: { sound: true },
  };
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

export function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__bizcraft_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    // Private mode or blocked storage: fall back to memory.
  }
  return memoryStorage();
}

/** Merge a loaded object onto defaults so missing keys never break the UI. */
export function hydrate(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const clean = {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    coins: Number.isFinite(raw.coins) ? raw.coins : 0,
    totalEarned: Number.isFinite(raw.totalEarned) ? raw.totalEarned : 0,
    totalPlays: Number.isFinite(raw.totalPlays) ? raw.totalPlays : 0,
    progress: raw.progress && typeof raw.progress === 'object' ? raw.progress : {},
    mastery: raw.mastery && typeof raw.mastery === 'object' ? raw.mastery : {},
    businesses: { ...base.businesses, ...(raw.businesses && typeof raw.businesses === 'object' ? raw.businesses : {}) },
    settings: { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
  };
  return clean;
}

export function loadSave(storage = getStorage()) {
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return defaultSave();
    return hydrate(JSON.parse(text));
  } catch {
    return defaultSave();
  }
}

export function persistSave(save, storage = getStorage()) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage = getStorage()) {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  return defaultSave();
}
