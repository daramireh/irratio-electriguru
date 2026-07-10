// ontologia/store.js — puerta única al estado persistido (F2 § migración)
// Prefijo v2: 'melior.v2.'  Prefijo v1 (legacy): 'eg_'
// API: get/set/clear — idéntica al objeto LS anterior (adapter de compatibilidad).
// migrarV1aV2(): lee claves eg_* y las escribe como melior.v2.* — no-op si ya migrado.
'use strict';

const Store = (() => {
  const PREFIX    = 'melior.v2.';
  const PREFIX_V1 = 'eg_';

  function get(k, fb) {
    try {
      const v = localStorage.getItem(PREFIX + k);
      return v !== null ? JSON.parse(v) : fb;
    } catch { return fb; }
  }

  function set(k, v) {
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch {}
  }

  function clear() {
    Object.keys(localStorage)
      .filter(k => k.startsWith(PREFIX))
      .forEach(k => localStorage.removeItem(k));
  }

  function migrarV1aV2() {
    const v1Keys = Object.keys(localStorage).filter(k => k.startsWith(PREFIX_V1));
    if (!v1Keys.length) return;
    const hasV2 = Object.keys(localStorage).some(k => k.startsWith(PREFIX));
    if (hasV2) return; // ya migrado

    v1Keys.forEach(k => {
      try {
        const shortKey = k.slice(PREFIX_V1.length); // 'perfil', 'serie', etc.
        const raw = localStorage.getItem(k);
        if (raw !== null) set(shortKey, JSON.parse(raw));
      } catch {}
    });
  }

  return { get, set, clear, migrarV1aV2 };
})();
