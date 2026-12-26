import { useState } from 'react';

const KEY = 'applytrail:pref:theme';

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light');
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
    setDark(next);
  };

  return { dark, toggle };
}
