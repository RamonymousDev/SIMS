import { createSignal, onSettled } from 'solid-js';
import type { ThemeMode } from '../types/domain';
import type { Notify } from './useToast';

export function useTheme(notify: Notify) {
  const [theme, setTheme] = createSignal<ThemeMode>('light');

  function setThemeMode(next: ThemeMode, persist = true) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    if (persist) {
      try {
        localStorage.setItem('lg-theme', next);
      } catch {
        notify('Tema tidak dapat disimpan di browser ini.', 'danger');
      }
    }
  }

  function toggleTheme() {
    setThemeMode(theme() === 'dark' ? 'light' : 'dark');
  }

  onSettled(() => {
    let savedTheme: string | null = null;
    try {
      savedTheme = localStorage.getItem('lg-theme');
    } catch {
      savedTheme = null;
    }
    setThemeMode(savedTheme === 'dark' || (!savedTheme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light', false);
  });

  return { theme, toggleTheme };
}
