import { useCallback, useEffect, useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

const KEY = 'pocket.theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const THEME_COLOR: Record<Theme, string> = { light: '#fafaf9', dark: '#0c0c0d' };

export function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export const resolve = (pref: ThemePref): Theme => (pref === 'system' ? (media().matches ? 'dark' : 'light') : pref);

/** Same logic as the inline script in index.html, which runs before first paint. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

export function useTheme() {
  const [pref, setPrefState] = useState<ThemePref>(readPref);
  const [theme, setTheme] = useState<Theme>(() => resolve(readPref()));

  useEffect(() => {
    const t = resolve(pref);
    setTheme(t);
    applyTheme(t);
    if (pref !== 'system') return;
    // Follow the phone's setting live while on "System".
    const mq = media();
    const onChange = () => {
      const next = resolve('system');
      setTheme(next);
      applyTheme(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  const setPref = useCallback((p: ThemePref) => {
    try {
      if (p === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, p);
    } catch {
      /* storage unavailable: theme still applies for this visit */
    }
    setPrefState(p);
  }, []);

  /** Quick toggle: flips what you see now, as an explicit choice. */
  const toggle = useCallback(() => setPref(theme === 'dark' ? 'light' : 'dark'), [theme, setPref]);

  return { pref, theme, setPref, toggle };
}

export type ThemeApi = ReturnType<typeof useTheme>;
