import { create } from 'zustand';

const STORAGE_KEY = 'tnt_theme';

function applyTheme(mode) {
  if (mode === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

const initial = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  return 'light';
})();

applyTheme(initial);

const useThemeStore = create((set) => ({
  mode: initial,
  setMode: (mode) => {
    try { localStorage.setItem(STORAGE_KEY, mode); } catch {}
    applyTheme(mode);
    set({ mode });
  },
  toggle: () => {
    set((state) => {
      const next = state.mode === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(STORAGE_KEY, next); } catch {}
      applyTheme(next);
      return { mode: next };
    });
  },
}));

export default useThemeStore;
